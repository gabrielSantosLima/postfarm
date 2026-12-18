import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import logoUrl from "../../assets/logo.svg";
import { Badge } from "../components/Badge";
import { Button, IconButton } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { Inspector } from "../editor/Inspector";
import { SlideOverview } from "../editor/SlideOverview";
import { SlideStage } from "../editor/SlideStage";
import { createEditorStore, useEditorStore, type EditorStore } from "../editor/store";
import { ExportDialog } from "../export/ExportDialog";
import { exportPostfarmBlob } from "../files/postfarm";
import { en } from "../i18n/en";
import {
  collectAssetIds,
  loadDeckAssetUrls,
  revokeBlobUrls,
} from "../images/repository";
import { downloadBlob, slugify } from "../lib/download";
import { clamp, elementLabel } from "../lib/geometry";
import type { Deck, Slide, ThemeId } from "../model/types";
import { getDeck, putDeck } from "../persistence/decks";
import { loadPreferences, savePreferences } from "../persistence/prefs";
import { refreshDeckThumbnails } from "../persistence/thumbnails";
import { LAYOUT_IDS, type LayoutId } from "../slides/layouts";
import { renderSlideThumbnailDataUrl } from "../slides/thumbnail";
import { THEME_LIST, THEMES } from "../themes/themes";
import { CommandPalette, type PaletteCommand } from "./CommandPalette";
import { PreviewDialog } from "./PreviewDialog";
import { navigate } from "./router";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { SlideContextMenu } from "../editor/SlideContextMenu";

const RAIL_LAYOUT_LABELS: Record<LayoutId, string> = {
  cover: en.editor.layoutCover,
  statement: en.editor.layoutStatement,
  bullets: en.editor.layoutBullets,
  chart: en.editor.layoutChart,
  quote: en.editor.layoutQuote,
  cta: en.editor.layoutCta,
};

function slideDisplayLabel(slide: Slide): string {
  for (const element of slide.elements) {
    if (
      element.type === "text" &&
      (element.preset === "title" || element.preset === "kicker" || element.preset === "quote")
    ) {
      const text = element.text.trim().replace(/\s+/g, " ");
      if (text) return text;
    }
  }
  const firstText = slide.elements.find((element) => element.type === "text" && element.text.trim());
  if (firstText && firstText.type === "text") {
    return firstText.text.trim().replace(/\s+/g, " ");
  }
  return en.editor.railLabelFallback;
}

type EditorScreenProps = {
  deckId: string;
};

type LoadState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error"; message: string }
  | { status: "ready"; deck: Deck };

export function EditorScreen({ deckId }: EditorScreenProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    getDeck(deckId)
      .then((deck) => {
        if (cancelled) return;
        setState(deck ? { status: "ready", deck } : { status: "missing" });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : en.toast.loadFailed;
        setState({ status: "error", message });
      });
    return () => {
      cancelled = true;
    };
  }, [deckId]);

  if (state.status === "loading") {
    return (
      <div className="library-page">
        <div className="library-state" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <p>{en.editor.loadingDeck}</p>
        </div>
      </div>
    );
  }

  if (state.status === "missing" || state.status === "error") {
    return (
      <div className="library-page">
        <div className="library-state" role={state.status === "error" ? "alert" : undefined}>
          <Icon name="warning" size={28} />
          <h2>{en.editor.notFoundTitle}</h2>
          <p>{state.status === "error" ? state.message : en.editor.notFoundBody}</p>
          <Button
            variant="secondary"
            icon="arrowBack"
            onClick={() => navigate({ name: "library" })}
          >
            {en.editor.backToLibrary}
          </Button>
        </div>
      </div>
    );
  }

  const savedSlideId = loadPreferences().lastSlideByDeck[state.deck.id] ?? null;
  return (
    <EditorWorkspace
      key={state.deck.id}
      initialDeck={state.deck}
      initialSlideId={savedSlideId}
    />
  );
}

const SAVE_DEBOUNCE_MS = 600;

function useAutosave(
  store: EditorStore,
  assetDataUrlsRef: { current: Record<string, string> },
) {
  const deckRef = useRef(store.getState().deck);
  const pendingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return store.subscribe(() => {
      const { deck, saveStatus } = store.getState();
      if (saveStatus !== "saving") return;
      deckRef.current = deck;
      pendingRef.current = true;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        void flush();
      }, SAVE_DEBOUNCE_MS);
    });

    async function flush() {
      if (!pendingRef.current) return;
      pendingRef.current = false;
      const deckToSave = deckRef.current;
      try {
        await putDeck(deckToSave);
        const dataUrls = assetDataUrlsRef.current;
        await refreshDeckThumbnails(deckToSave, (targetDeck, index) =>
          renderSlideThumbnailDataUrl(targetDeck, index, dataUrls),
        );
        store.markSaved();
      } catch (error) {
        pendingRef.current = true;
        const message = error instanceof Error ? error.message : en.toast.saveFailed;
        store.setSaveStatus("error", message);
      }
    }

    function handleBeforeUnload() {
      if (pendingRef.current) {
        pendingRef.current = false;
        void putDeck(deckRef.current);
      }
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (pendingRef.current) {
        pendingRef.current = false;
        void putDeck(deckRef.current);
      }
    };
  }, [store, assetDataUrlsRef]);

  const flushNow = useCallback(async () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingRef.current) {
      pendingRef.current = false;
      await putDeck(deckRef.current);
    }
  }, []);

  return { flushNow };
}

function EditorWorkspace({
  initialDeck,
  initialSlideId,
}: {
  initialDeck: Deck;
  initialSlideId: string | null;
}) {
  const { showToast } = useToast();
  const store = useMemo(
    () => createEditorStore(initialDeck, initialSlideId),
    [initialDeck, initialSlideId],
  );
  const state = useEditorStore(store);
  const { deck, activeSlideId } = state;
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
  const [assetDataUrls, setAssetDataUrls] = useState<Record<string, string>>({});
  const assetDataUrlsRef = useRef<Record<string, string>>({});
  assetDataUrlsRef.current = assetDataUrls;
  const { flushNow } = useAutosave(store, assetDataUrlsRef);
  const [deleteSlideIds, setDeleteSlideIds] = useState<string[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [selectedSlideIds, setSelectedSlideIds] = useState<string[]>(() => [
    initialSlideId && initialDeck.slides.some((slide) => slide.id === initialSlideId)
      ? initialSlideId
      : initialDeck.slides[0]?.id ?? "",
  ]);
  const [railWidth, setRailWidth] = useState(() => loadPreferences().railWidth);
  const [inspectorWidth, setInspectorWidth] = useState(() => loadPreferences().inspectorWidth);
  const [panelsHidden, setPanelsHidden] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [nameDraft, setNameDraft] = useState(deck.name);
  const [slideMenu, setSlideMenu] = useState<{
    x: number;
    y: number;
    slideId: string;
  } | null>(null);
  const [dragSlideId, setDragSlideId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    slideId: string;
    position: "before" | "after";
  } | null>(null);
  const assetKey = collectAssetIds(deck).join("|");
  const stageScrollRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const slideSelectionAnchorRef = useRef<string | null>(activeSlideId);
  const spaceRef = useRef(false);
  const panRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let createdBlobUrls: Record<string, string> = {};
    loadDeckAssetUrls(store.getState().deck)
      .then((result) => {
        if (cancelled) {
          revokeBlobUrls(result.blobUrls);
          return;
        }
        createdBlobUrls = result.blobUrls;
        setAssetUrls(result.blobUrls);
        setAssetDataUrls(result.dataUrls);
        if (result.missing.length > 0) {
          showToast(en.library.missingAssets, "error");
        }
      })
      .catch(() => {
        if (!cancelled) showToast(en.toast.loadFailed, "error");
      });
    return () => {
      cancelled = true;
      revokeBlobUrls(createdBlobUrls);
    };
  }, [assetKey, store, showToast]);

  useEffect(() => {
    setNameDraft(deck.name);
  }, [deck.name]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const preferences = loadPreferences();
      savePreferences({ ...preferences, railWidth, inspectorWidth });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [railWidth, inspectorWidth]);

  useEffect(() => {
    setSelectedSlideIds((current) => {
      const valid = current.filter((id) => deck.slides.some((slide) => slide.id === id));
      if (valid.length === 0) return activeSlideId ? [activeSlideId] : [];
      if (valid.length === 1 && activeSlideId && valid[0] !== activeSlideId) {
        return [activeSlideId];
      }
      if (valid.length > 1 && activeSlideId && !valid.includes(activeSlideId)) {
        return deck.slides
          .map((slide) => slide.id)
          .filter((id) => valid.includes(id) || id === activeSlideId);
      }
      return valid;
    });
  }, [deck.slides, activeSlideId]);

  useEffect(() => {
    const preferences = loadPreferences();
    savePreferences({
      ...preferences,
      lastView: "editor",
      lastDeckId: deck.id,
      lastSlideByDeck: {
        ...preferences.lastSlideByDeck,
        [deck.id]: activeSlideId,
      },
    });
    const activeThumb = document.querySelector<HTMLElement>(
      ".rail-item.active .rail-thumb",
    );
    activeThumb?.scrollIntoView({ block: "nearest" });
  }, [deck.id, activeSlideId]);

  const activeIndex = Math.max(
    0,
    deck.slides.findIndex((slide) => slide.id === activeSlideId),
  );
  const activeSlide = deck.slides[activeIndex] ?? deck.slides[0];
  const slideUrls = useMemo(
    () =>
      deck.slides.map((_, index) =>
        renderSlideThumbnailDataUrl(deck, index, assetDataUrls),
      ),
    [deck, assetDataUrls],
  );

  const handleEditingChange = useCallback((id: string | null) => {
    setEditingId(id);
  }, []);

  useEffect(() => {
    function handleAddMenuPointerDown(event: PointerEvent) {
      if (!addMenuRef.current?.contains(event.target as Node)) setAddMenuOpen(false);
    }
    function handleAddMenuKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setAddMenuOpen(false);
    }
    if (!addMenuOpen) return;
    document.addEventListener("pointerdown", handleAddMenuPointerDown, true);
    document.addEventListener("keydown", handleAddMenuKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleAddMenuPointerDown, true);
      document.removeEventListener("keydown", handleAddMenuKeyDown);
    };
  }, [addMenuOpen]);

  useEffect(() => {
    const el = stageScrollRef.current;
    if (!el) return;
    function handleWheel(event: WheelEvent) {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      setZoom((current) =>
        clamp(current * (event.deltaY < 0 ? 1.1 : 0.9), 0.5, 2),
      );
    }
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      return (
        target.isContentEditable ||
        Boolean(target.closest("input, textarea, select, button"))
      );
    }
    function handleSpaceDown(event: KeyboardEvent) {
      if (event.code !== "Space") return;
      if (document.querySelector(".dialog-backdrop, .preview-backdrop, .palette-backdrop")) {
        return;
      }
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      spaceRef.current = true;
      setSpaceHeld(true);
    }
    function handleSpaceUp(event: Event) {
      if (event instanceof KeyboardEvent && event.code !== "Space") return;
      spaceRef.current = false;
      setSpaceHeld(false);
    }
    window.addEventListener("keydown", handleSpaceDown);
    window.addEventListener("keyup", handleSpaceUp);
    window.addEventListener("blur", handleSpaceUp);
    return () => {
      window.removeEventListener("keydown", handleSpaceDown);
      window.removeEventListener("keyup", handleSpaceUp);
      window.removeEventListener("blur", handleSpaceUp);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        document.querySelector(
          ".dialog-backdrop, .preview-backdrop, .palette-backdrop, .context-menu",
        )
      ) {
        return;
      }
      const current = store.getState();
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (mod && key === "k") {
        event.preventDefault();
        setPaletteOpen(true);
        return;
      }
      if (mod && (event.key === "/" || event.key === "?")) {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (mod && event.key === "\\") {
        event.preventDefault();
        setPanelsHidden((hidden) => !hidden);
        return;
      }
      if (mod && event.key === "0") {
        event.preventDefault();
        setZoom(1);
        return;
      }
      if (mod && (event.key === "+" || event.key === "=")) {
        event.preventDefault();
        setZoom((currentZoom) => clamp(currentZoom + 0.1, 0.5, 2));
        return;
      }
      if (mod && event.key === "-") {
        event.preventDefault();
        setZoom((currentZoom) => clamp(currentZoom - 0.1, 0.5, 2));
        return;
      }
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable) return;
        if (target.closest("input, textarea, select")) return;
      }
      if (!mod && event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (!mod && key === "g") {
        event.preventDefault();
        setOverviewOpen((open) => !open);
        return;
      }

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) store.redo();
        else store.undo();
        return;
      }
      if (mod && key === "y") {
        event.preventDefault();
        store.redo();
        return;
      }
      if (mod && key === "d") {
        event.preventDefault();
        if (
          target instanceof Element &&
          target.closest(".slide-rail, .slide-overview") &&
          selectedSlideIds.length > 1
        ) {
          duplicateSlidesAndSelect(selectedSlideIds);
        } else {
          store.duplicateSelected();
        }
        return;
      }
      if (mod && key === "c") {
        if (current.selectedElementIds.length > 0) {
          event.preventDefault();
          store.copySelection();
        }
        return;
      }
      if (mod && key === "v") {
        event.preventDefault();
        store.pasteClipboard();
        return;
      }
      if (mod && key === "a") {
        event.preventDefault();
        if (
          target instanceof Element &&
          target.closest(".slide-rail, .slide-overview")
        ) {
          setSelectedSlideIds(deck.slides.map((slide) => slide.id));
        } else {
          store.selectAllElements();
        }
        return;
      }
      if (mod && (event.key === "]" || event.key === "[")) {
        if (current.selectedElementIds.length === 1) {
          event.preventDefault();
          store.reorderElement(
            current.selectedElementIds[0] ?? "",
            event.key === "]" ? "forward" : "backward",
          );
        }
        return;
      }
      if (event.key === "Tab" && !mod) {
        if (
          target instanceof Element &&
          target.closest(".slide-rail, .slide-overview")
        ) {
          return;
        }
        const slide = current.deck.slides.find((item) => item.id === current.activeSlideId);
        if (slide && slide.elements.length > 0) {
          event.preventDefault();
          const ids = slide.elements.map((element) => element.id);
          const currentIndex = current.selectedElementIds.length
            ? ids.indexOf(current.selectedElementIds[current.selectedElementIds.length - 1] ?? "")
            : -1;
          const nextIndex =
            (currentIndex + (event.shiftKey ? -1 : 1) + ids.length) % ids.length;
          const nextId = ids[nextIndex];
          if (nextId) store.selectElement(nextId, false);
        }
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (
          target instanceof Element &&
          target.closest(".slide-rail, .slide-overview") &&
          selectedSlideIds.length > 0
        ) {
          event.preventDefault();
          requestDeleteSlides(selectedSlideIds);
          return;
        }
        if (current.selectedElementIds.length > 0) {
          event.preventDefault();
          store.deleteSelected();
        }
        return;
      }
      if (event.key === "Escape") {
        if (mobileInspectorOpen) {
          setMobileInspectorOpen(false);
          return;
        }
        if (overviewOpen) {
          setOverviewOpen(false);
          return;
        }
        if (
          target instanceof Element &&
          target.closest(".slide-rail, .slide-overview") &&
          selectedSlideIds.length > 1
        ) {
          setSelectedSlideIds([activeSlideId]);
          return;
        }
        if (editingId) setEditingId(null);
        if (current.selectedElementIds.length > 0) store.setSelectedElements([]);
        return;
      }
      if (event.key === "Enter" && !mod) {
        if (current.selectedElementIds.length === 1 && !editingId) {
          const slide = current.deck.slides.find((item) => item.id === current.activeSlideId);
          const element = slide?.elements.find(
            (item) => item.id === current.selectedElementIds[0],
          );
          if (element && element.type === "text" && element.preset !== "page") {
            event.preventDefault();
            setEditingId(element.id);
          }
        }
        return;
      }
      if (event.key === "PageUp" || event.key === "PageDown") {
        const index = current.deck.slides.findIndex((item) => item.id === current.activeSlideId);
        const nextIndex = index + (event.key === "PageDown" ? 1 : -1);
        const nextSlide = current.deck.slides[nextIndex];
        if (nextSlide) {
          event.preventDefault();
          store.setActiveSlide(nextSlide.id);
          setEditingId(null);
        }
        return;
      }
      const step = event.shiftKey ? 2 : 0.5;
      let dx = 0;
      let dy = 0;
      if (event.key === "ArrowLeft") dx = -step;
      if (event.key === "ArrowRight") dx = step;
      if (event.key === "ArrowUp") dy = -step;
      if (event.key === "ArrowDown") dy = step;
      if ((dx !== 0 || dy !== 0) && current.selectedElementIds.length > 0) {
        event.preventDefault();
        store.moveSelectedBy(dx, dy);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    store,
    editingId,
    selectedSlideIds,
    overviewOpen,
    mobileInspectorOpen,
    activeSlideId,
    deck.slides,
  ]);

  useEffect(() => {
    if (!dropTarget) return;
    function clearDropTarget() {
      setDropTarget(null);
    }
    window.addEventListener("dragend", clearDropTarget);
    return () => window.removeEventListener("dragend", clearDropTarget);
  }, [dropTarget]);

  async function goBack() {
    try {
      await flushNow();
    } catch {
      showToast(en.toast.saveFailed, "error");
    }
    navigate({ name: "library" });
  }

  function commitName() {
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameDraft(deck.name);
      return;
    }
    if (trimmed !== deck.name) store.renameDeck(trimmed);
  }

  function requestDeleteSlides(slideIds: string[]) {
    const unique = Array.from(new Set(slideIds));
    if (unique.length === 0) return;
    if (deck.slides.length - unique.length < 1) {
      showToast("A carousel needs at least one slide.", "info");
      return;
    }
    setDeleteSlideIds(unique);
  }

  function handleSelectSlide(
    slideId: string,
    event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean },
  ) {
    const ids = deck.slides.map((slide) => slide.id);
    const anchor = slideSelectionAnchorRef.current ?? activeSlideId;
    if (event.shiftKey) {
      const anchorIndex = ids.indexOf(anchor);
      const targetIndex = ids.indexOf(slideId);
      if (anchorIndex >= 0 && targetIndex >= 0) {
        const [start, end] =
          anchorIndex < targetIndex
            ? [anchorIndex, targetIndex]
            : [targetIndex, anchorIndex];
        setSelectedSlideIds(ids.slice(start, end + 1));
      }
      store.setActiveSlide(slideId);
      setEditingId(null);
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      setSelectedSlideIds((current) => {
        const exists = current.includes(slideId);
        const next = exists
          ? current.filter((id) => id !== slideId)
          : [...current, slideId];
        return next.length > 0 ? next : [slideId];
      });
      slideSelectionAnchorRef.current = slideId;
      store.setActiveSlide(slideId);
      setEditingId(null);
      return;
    }
    slideSelectionAnchorRef.current = slideId;
    setSelectedSlideIds([slideId]);
    setEditingId(null);
    store.setActiveSlide(slideId);
  }

  function duplicateSlidesAndSelect(ids: string[]) {
    const copies = store.duplicateSlides(ids);
    if (copies.length > 0) {
      setSelectedSlideIds(copies);
      slideSelectionAnchorRef.current = copies[0] ?? null;
    }
  }

  function reorderSlide(
    draggedId: string,
    targetSlideId: string,
    position: "before" | "after",
  ) {
    if (!draggedId || draggedId === targetSlideId) return;
    const fromIndex = deck.slides.findIndex((slide) => slide.id === draggedId);
    const targetIndex = deck.slides.findIndex((slide) => slide.id === targetSlideId);
    if (fromIndex < 0 || targetIndex < 0) return;
    let insertIndex = targetIndex + (position === "after" ? 1 : 0);
    if (fromIndex < insertIndex) insertIndex -= 1;
    store.moveSlide(draggedId, insertIndex);
  }

  function handleSlideDrop(
    event: DragEvent,
    targetSlideId: string,
    position: "before" | "after",
  ) {
    event.preventDefault();
    const draggedId = dragSlideId ?? event.dataTransfer.getData("text/plain");
    setDropTarget(null);
    setDragSlideId(null);
    reorderSlide(draggedId, targetSlideId, position);
  }

  function beginPanelResize(side: "rail" | "inspector", event: ReactPointerEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = side === "rail" ? railWidth : inspectorWidth;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    function handleMove(moveEvent: PointerEvent) {
      const delta = moveEvent.clientX - startX;
      if (side === "rail") {
        setRailWidth(clamp(startWidth + delta, 180, 340));
      } else {
        setInspectorWidth(clamp(startWidth - delta, 260, 440));
      }
    }
    function handleUp() {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
  }

  async function handleExportPostfarm() {
    try {
      const blob = await exportPostfarmBlob(deck);
      downloadBlob(blob, `${slugify(deck.name)}.postfarm`);
      showToast(en.toast.postfarmExportDone, "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      showToast(
        message ? `${en.toast.postfarmExportFailed} ${message}` : en.toast.postfarmExportFailed,
        "error",
      );
    }
  }

  function handlePanStart(event: ReactPointerEvent<HTMLDivElement>) {
    const el = event.currentTarget;
    if (event.button === 1 || (event.button === 0 && spaceRef.current)) {
      event.preventDefault();
      el.setPointerCapture(event.pointerId);
      panRef.current = {
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
        scrollLeft: el.scrollLeft,
        scrollTop: el.scrollTop,
      };
      setIsPanning(true);
    }
  }

  function handlePanMove(event: ReactPointerEvent<HTMLDivElement>) {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    const el = event.currentTarget;
    el.scrollLeft = pan.scrollLeft - (event.clientX - pan.clientX);
    el.scrollTop = pan.scrollTop - (event.clientY - pan.clientY);
  }

  function handlePanEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const pan = panRef.current;
    if (pan && pan.pointerId === event.pointerId) {
      panRef.current = null;
      setIsPanning(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }
  }

  const paletteCommands: PaletteCommand[] = [
    {
      id: "preview",
      group: "Navigate",
      label: en.editor.preview,
      keywords: "present fullscreen",
      run: () => setPreviewOpen(true),
    },
    {
      id: "export-png",
      group: "Navigate",
      label: en.editor.export,
      keywords: "png download",
      run: () => setExportOpen(true),
    },
    {
      id: "export-postfarm",
      group: "Navigate",
      label: en.editor.exportPostfarmCommand,
      keywords: "download backup file",
      run: () => void handleExportPostfarm(),
    },
    {
      id: "toggle-panels",
      group: "View",
      label: en.editor.togglePanels,
      shortcut: "Ctrl+\\",
      run: () => setPanelsHidden((hidden) => !hidden),
    },
    {
      id: "shortcuts",
      group: "View",
      label: en.editor.shortcutsButton,
      shortcut: "?",
      run: () => setShortcutsOpen(true),
    },
    {
      id: "undo",
      group: "History",
      label: en.editor.undo,
      shortcut: "Ctrl+Z",
      run: () => store.undo(),
    },
    {
      id: "redo",
      group: "History",
      label: en.editor.redo,
      shortcut: "Ctrl+Shift+Z",
      run: () => store.redo(),
    },
    {
      id: "add-title",
      group: "Add",
      label: en.editor.addText,
      run: () => store.addText("title"),
    },
    {
      id: "add-body",
      group: "Add",
      label: en.editor.addBodyText,
      run: () => store.addText("body"),
    },
    {
      id: "add-shape",
      group: "Add",
      label: en.editor.addShape,
      run: () => store.addShape(),
    },
    {
      id: "add-chart",
      group: "Add",
      label: en.editor.addChart,
      run: () => store.addChart(),
    },
    {
      id: "add-page",
      group: "Add",
      label: en.editor.addPageNumber,
      run: () => store.addText("page"),
    },
    ...LAYOUT_IDS.map((layout) => ({
      id: `slide-${layout}`,
      group: "New slide",
      label: `${en.editor.newSlidePrefix} ${RAIL_LAYOUT_LABELS[layout]} ${en.editor.newSlideSuffix}`,
      keywords: "add slide layout",
      run: () => store.addSlide(layout),
    })),
    ...LAYOUT_IDS.map((layout) => ({
      id: `apply-${layout}`,
      group: "Layout preset",
      label: `${en.editor.applyLayoutPrefix} ${RAIL_LAYOUT_LABELS[layout]} ${en.editor.applyLayoutSuffix}`,
      keywords: "replace layout",
      run: () => store.applyLayout(layout),
    })),
    ...THEME_LIST.map((themeOption) => ({
      id: `theme-${themeOption.id}`,
      group: "Theme",
      label: `${en.editor.themePrefix} ${themeOption.name}`,
      keywords: themeOption.description,
      run: () => store.setTheme(themeOption.id as ThemeId),
    })),
    {
      id: "zoom-in",
      group: "View",
      label: en.editor.zoomIn,
      shortcut: "Ctrl++",
      run: () => setZoom((current) => clamp(current + 0.1, 0.5, 2)),
    },
    {
      id: "zoom-out",
      group: "View",
      label: en.editor.zoomOut,
      shortcut: "Ctrl+-",
      run: () => setZoom((current) => clamp(current - 0.1, 0.5, 2)),
    },
    {
      id: "zoom-fit",
      group: "View",
      label: en.editor.fitZoom,
      shortcut: "Ctrl+0",
      run: () => setZoom(1),
    },
    {
      id: "duplicate-slide",
      group: "Slide",
      label: en.editor.duplicateSlide,
      shortcut: "Ctrl+D",
      run: () => store.duplicateSlide(activeSlideId),
    },
    {
      id: "delete-slide",
      group: "Slide",
      label: en.editor.deleteSlideShort,
      run: () => requestDeleteSlides([activeSlideId]),
    },
    {
      id: "move-slide-up",
      group: "Slide",
      label: en.editor.moveSlideEarlier,
      shortcut: "Alt+↑",
      run: () => store.moveSlideBy(activeSlideId, -1),
    },
    {
      id: "move-slide-down",
      group: "Slide",
      label: en.editor.moveSlideLater,
      shortcut: "Alt+↓",
      run: () => store.moveSlideBy(activeSlideId, 1),
    },
    ...deck.slides.map((slide, index) => ({
      id: `goto-${slide.id}`,
      group: "Go to slide",
      label: `${index + 1}. ${slideDisplayLabel(slide)}`,
      keywords: "jump navigate",
      run: () => {
        setEditingId(null);
        store.setActiveSlide(slide.id);
      },
    })),
  ];

  const theme = THEMES[deck.themeId];
  const saveBadge =
    state.saveStatus === "saved"
      ? { tone: "accent" as const, label: en.editor.saved, icon: "check" as const }
      : state.saveStatus === "saving"
        ? { tone: "neutral" as const, label: en.editor.saving, icon: "save" as const }
        : { tone: "danger" as const, label: en.editor.saveError, icon: "warning" as const };
  const selectedCount = state.selectedElementIds.length;
  const singleSelected =
    selectedCount === 1
      ? activeSlide?.elements.find((element) => element.id === state.selectedElementIds[0])
      : undefined;
  const selectionStatus =
    selectedCount === 0
      ? en.editor.statusSelectionNone
      : selectedCount === 1
        ? `${en.editor.statusSelectionOne}: ${singleSelected ? elementLabel(singleSelected) : "1"}`
        : en.editor.statusSelectionMany(selectedCount);

  return (
    <div className={`editor-shell${mobileInspectorOpen ? " mobile-sheet-open" : ""}`}>
      <header className="editor-topbar">
        <IconButton icon="arrowBack" label={en.editor.back} onClick={() => void goBack()} />
        <img src={logoUrl} alt="" className="brand-mark" width={24} height={24} />
        <input
          className="deck-title-input"
          aria-label={en.editor.deckName}
          value={nameDraft}
          maxLength={120}
          onChange={(event) => setNameDraft(event.target.value)}
          onBlur={commitName}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              setNameDraft(deck.name);
              event.currentTarget.blur();
            }
          }}
        />
        <div className="topbar-history">
          <IconButton
            icon="undo"
            label={en.editor.undo}
            tooltip={`${en.editor.undo} (Ctrl+Z)`}
            disabled={state.history.past.length === 0}
            onClick={() => store.undo()}
          />
          <IconButton
            icon="redo"
            label={en.editor.redo}
            tooltip={`${en.editor.redo} (Ctrl+Shift+Z)`}
            disabled={state.history.future.length === 0}
            onClick={() => store.redo()}
          />
        </div>
        <div className="spacer" />
        <Badge tone={saveBadge.tone}>
          <Icon name={saveBadge.icon} size={12} />
          {saveBadge.label}
        </Badge>
        <div className="topbar-actions">
          <IconButton
            icon="search"
            label={en.editor.commandPalette}
            tooltip={`${en.editor.commandPalette} (Ctrl+K)`}
            onClick={() => setPaletteOpen(true)}
          />
          <IconButton
            icon="panels"
            label={en.editor.togglePanels}
            tooltip={`${en.editor.togglePanels} (Ctrl+\\)`}
            onClick={() => setPanelsHidden((hidden) => !hidden)}
          />
          <Button
            variant="secondary"
            icon="preview"
            onClick={() => setPreviewOpen(true)}
          >
            {en.editor.preview}
          </Button>
          <Button
            variant="primary"
            icon="download"
            onClick={() => setExportOpen(true)}
          >
            {en.editor.export}
          </Button>
        </div>
      </header>

      <div
        className={`editor-body${panelsHidden ? " panels-hidden" : ""}`}
        style={{
          ["--rail-width" as string]: `${railWidth}px`,
          ["--inspector-width" as string]: `${inspectorWidth}px`,
        }}
      >
        <aside className="slide-rail" aria-label={en.editor.slides}>
          <div className="rail-head">
            <span>
              <Icon name="slides" size={14} />
              {en.editor.slides}
            </span>
            <div className="rail-head-actions" ref={addMenuRef}>
              <IconButton
                icon="add"
                label={en.editor.addSlide}
                tooltip={en.editor.railAddSlideMenu}
                aria-haspopup="menu"
                aria-expanded={addMenuOpen}
                onClick={() => setAddMenuOpen((open) => !open)}
              />
              {addMenuOpen ? (
                <div className="rail-menu" role="menu" aria-label={en.editor.railAddSlideMenu}>
                  {LAYOUT_IDS.map((layout) => (
                    <button
                      key={layout}
                      type="button"
                      role="menuitem"
                      className="rail-menu-item"
                      onClick={() => {
                        store.addSlide(layout);
                        setAddMenuOpen(false);
                      }}
                    >
                      {RAIL_LAYOUT_LABELS[layout]}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          {selectedSlideIds.length > 1 ? (
            <div className="rail-bulk-bar" role="group" aria-label={en.editor.bulkActions}>
              <span>{en.editor.slidesSelected(selectedSlideIds.length)}</span>
              <IconButton
                icon="duplicate"
                label={en.editor.duplicateSelectedSlides}
                tooltip={`${en.editor.duplicateSelectedSlides} (Ctrl+D)`}
                onClick={() => duplicateSlidesAndSelect(selectedSlideIds)}
              />
              <IconButton
                icon="delete"
                label={en.editor.deleteSelectedSlides}
                tone="danger"
                onClick={() => requestDeleteSlides(selectedSlideIds)}
              />
              <IconButton
                icon="close"
                label={en.editor.clearSlideSelection}
                onClick={() => setSelectedSlideIds([activeSlideId])}
              />
            </div>
          ) : null}
          <div className="rail-scroll">
            <ol className="rail-list">
              {deck.slides.map((slide, index) => {
                const active = slide.id === activeSlideId;
                const multiSelected =
                  selectedSlideIds.length > 1 && selectedSlideIds.includes(slide.id);
                const isDropTarget =
                  dropTarget?.slideId === slide.id && dragSlideId !== slide.id;
                const dropClass = isDropTarget ? `drop-${dropTarget.position}` : "";
                return (
                  <li
                    key={slide.id}
                    className={[
                      "rail-item",
                      active ? "active" : "",
                      multiSelected ? "multi-selected" : "",
                      dropClass,
                      dragSlideId === slide.id ? "dragging" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    draggable
                    onDragStart={(event) => {
                      setDragSlideId(slide.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", slide.id);
                    }}
                    onDragEnd={() => {
                      setDragSlideId(null);
                      setDropTarget(null);
                    }}
                    onDragOver={(event) => {
                      if (!dragSlideId && !event.dataTransfer.types.includes("text/plain")) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      const rect = event.currentTarget.getBoundingClientRect();
                      const position =
                        event.clientY < rect.top + rect.height / 2 ? "before" : "after";
                      if (
                        dropTarget?.slideId !== slide.id ||
                        dropTarget.position !== position
                      ) {
                        setDropTarget({ slideId: slide.id, position });
                      }
                    }}
                    onDragLeave={() => {
                      if (dropTarget?.slideId === slide.id) setDropTarget(null);
                    }}
                    onDrop={(event) =>
                      handleSlideDrop(
                        event,
                        slide.id,
                        dropTarget?.slideId === slide.id ? dropTarget.position : "after",
                      )
                    }
                    onContextMenu={(event) => {
                      event.preventDefault();
                      setSlideMenu({ x: event.clientX, y: event.clientY, slideId: slide.id });
                    }}
                  >
                    <button
                      type="button"
                      className="rail-thumb"
                      aria-label={en.editor.slideLabel(index, deck.slides.length)}
                      aria-current={active ? "true" : undefined}
                      aria-pressed={multiSelected}
                      onClick={(event) =>
                        handleSelectSlide(slide.id, {
                          shiftKey: event.shiftKey,
                          ctrlKey: event.ctrlKey,
                          metaKey: event.metaKey,
                        })
                      }
                      onKeyDown={(event) => {
                        if (event.altKey && event.key === "ArrowUp") {
                          event.preventDefault();
                          store.moveSlideBy(slide.id, -1);
                        } else if (event.altKey && event.key === "ArrowDown") {
                          event.preventDefault();
                          store.moveSlideBy(slide.id, 1);
                        }
                      }}
                    >
                      <img
                        src={slideUrls[index]}
                        alt=""
                        draggable={false}
                        loading={active || Math.abs(index - activeIndex) <= 2 ? "eager" : "lazy"}
                        decoding="async"
                      />
                      {multiSelected ? (
                        <span className="rail-check" aria-hidden="true">
                          <Icon name="check" size={12} />
                        </span>
                      ) : null}
                      <span className="rail-caption">
                        <span className="rail-caption-title">{slideDisplayLabel(slide)}</span>
                        <span className="rail-caption-num">{String(index + 1).padStart(2, "0")}</span>
                      </span>
                    </button>
                    <div className="rail-item-actions">
                      <IconButton
                        icon="duplicate"
                        label={en.editor.duplicateSlide}
                        tooltip={`${en.editor.duplicateSlide} (Ctrl+D)`}
                        onClick={() => store.duplicateSlide(slide.id)}
                      />
                      <IconButton
                        icon="delete"
                        label={en.editor.deleteSlide}
                        tooltip={en.editor.deleteSlide}
                        disabled={deck.slides.length <= 1}
                        onClick={() => requestDeleteSlides([slide.id])}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        <div
          className="panel-resizer panel-resizer-rail"
          role="separator"
          aria-orientation="vertical"
          aria-label={en.editor.resizeRail}
          onPointerDown={(event) => beginPanelResize("rail", event)}
        />

        <main className="editor-stage">
          <div className="stage-toolbar">
            <span>{en.editor.slideLabel(activeIndex, deck.slides.length)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {deck.canvas.width} × {deck.canvas.height}
            </span>
            <span className="spacer" />
            <IconButton
              icon={overviewOpen ? "fitScreen" : "gridView"}
              label={overviewOpen ? en.editor.canvasView : en.editor.overview}
              tooltip={overviewOpen ? en.editor.canvasView : en.editor.overview}
              aria-pressed={overviewOpen}
              onClick={() => setOverviewOpen((open) => !open)}
            />
            <span className="stage-theme">{theme.name}</span>
          </div>
          {overviewOpen ? (
            <SlideOverview
              deck={deck}
              slideUrls={slideUrls}
              slideLabels={deck.slides.map(slideDisplayLabel)}
              activeSlideId={activeSlideId}
              selectedSlideIds={selectedSlideIds}
              onSelectSlide={(slideId, event) => handleSelectSlide(slideId, event)}
              onOpenSlide={(slideId) => {
                setSelectedSlideIds([slideId]);
                slideSelectionAnchorRef.current = slideId;
                store.setActiveSlide(slideId);
                setEditingId(null);
                setOverviewOpen(false);
              }}
              onDuplicateSlide={(slideId) => store.duplicateSlide(slideId)}
              onDeleteSlide={(slideId) => requestDeleteSlides([slideId])}
              onAddSlide={() => {
                store.addSlide("statement");
                const newSlideId = store.getState().activeSlideId;
                if (newSlideId) {
                  setSelectedSlideIds([newSlideId]);
                  slideSelectionAnchorRef.current = newSlideId;
                }
              }}
              onReorder={reorderSlide}
              onDuplicateSelected={() => duplicateSlidesAndSelect(selectedSlideIds)}
              onDeleteSelected={() => requestDeleteSlides(selectedSlideIds)}
              onClearSelection={() => setSelectedSlideIds([activeSlideId])}
            />
          ) : (
            <div
              ref={stageScrollRef}
              className={[
                "stage-scroll",
                spaceHeld ? "can-pan" : "",
                isPanning ? "is-panning" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onPointerDown={handlePanStart}
              onPointerMove={handlePanMove}
              onPointerUp={handlePanEnd}
              onPointerCancel={handlePanEnd}
            >
              {activeSlide ? (
                <div
                  className="stage-frame"
                  style={{
                    ["--canvas-ratio" as string]: `${deck.canvas.width / deck.canvas.height}`,
                    ["--zoom" as string]: zoom,
                  }}
                >
                  <SlideStage
                    deck={deck}
                    slide={activeSlide}
                    slideIndex={activeIndex}
                    store={store}
                    selectedIds={state.selectedElementIds}
                    editingId={editingId}
                    assetUrls={assetUrls}
                    onEditingChange={handleEditingChange}
                  />
                </div>
              ) : null}
            </div>
          )}
        </main>

        <div
          className="panel-resizer panel-resizer-inspector"
          role="separator"
          aria-orientation="vertical"
          aria-label={en.editor.resizeInspector}
          onPointerDown={(event) => beginPanelResize("inspector", event)}
        />

        <Inspector
          store={store}
          state={state}
          onCloseMobile={() => setMobileInspectorOpen(false)}
        />
      </div>

      <footer className="editor-statusbar">
        <span>{en.editor.statusCanvas(deck.canvas.width, deck.canvas.height)}</span>
        <span className="status-sep" aria-hidden="true">·</span>
        <span>{en.editor.statusSlide(activeIndex, deck.slides.length)}</span>
        <span className="status-sep" aria-hidden="true">·</span>
        <span className="status-selection" aria-live="polite">
          {selectionStatus}
        </span>
        <div className="spacer" />
        <IconButton
          className="mobile-inspector-btn"
          icon="tune"
          label={en.editor.mobileInspector}
          tooltip={en.editor.mobileInspector}
          onClick={() => setMobileInspectorOpen((open) => !open)}
        />
        <div className="zoom-controls" role="group" aria-label={en.editor.zoomLabel}>
          <IconButton
            icon="zoomOut"
            label={en.editor.zoomOut}
            tooltip={`${en.editor.zoomOut} (Ctrl+-)`}
            onClick={() => setZoom((current) => clamp(current - 0.1, 0.5, 2))}
          />
          <button
            type="button"
            className="zoom-value"
            data-tooltip={`${en.editor.fitZoom} (Ctrl+0)`}
            onClick={() => setZoom(1)}
          >
            {Math.round(zoom * 100)}%
          </button>
          <IconButton
            icon="zoomIn"
            label={en.editor.zoomIn}
            tooltip={`${en.editor.zoomIn} (Ctrl++)`}
            onClick={() => setZoom((current) => clamp(current + 0.1, 0.5, 2))}
          />
          <IconButton
            icon="fitScreen"
            label={en.editor.fitZoom}
            tooltip={`${en.editor.fitZoom} (Ctrl+0)`}
            onClick={() => setZoom(1)}
          />
        </div>
        <IconButton
          icon="keyboard"
          label={en.editor.shortcutsButton}
          tooltip={`${en.editor.shortcutsButton} (?)`}
          onClick={() => setShortcutsOpen(true)}
        />
      </footer>

      {mobileInspectorOpen ? (
        <button
          type="button"
          className="mobile-sheet-backdrop"
          aria-label={en.editor.closeInspector}
          onClick={() => setMobileInspectorOpen(false)}
        />
      ) : null}

      {previewOpen ? (
        <PreviewDialog
          deck={deck}
          initialIndex={activeIndex}
          assetUrls={assetUrls}
          onClose={() => setPreviewOpen(false)}
        />
      ) : null}

      <ExportDialog
        open={exportOpen}
        deck={deck}
        activeSlideId={activeSlideId}
        onClose={() => setExportOpen(false)}
      />

      {slideMenu ? (
        <SlideContextMenu
          store={store}
          slideId={slideMenu.slideId}
          slideIndex={deck.slides.findIndex((slide) => slide.id === slideMenu.slideId)}
          slideCount={deck.slides.length}
          x={slideMenu.x}
          y={slideMenu.y}
          onClose={() => setSlideMenu(null)}
          onDelete={(slideId) => requestDeleteSlides([slideId])}
        />
      ) : null}

      <CommandPalette
        open={paletteOpen}
        commands={paletteCommands}
        onClose={() => setPaletteOpen(false)}
      />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <Dialog
        open={deleteSlideIds !== null}
        title={
          deleteSlideIds
            ? en.editor.deleteSlidesTitle(deleteSlideIds.length)
            : en.editor.deleteSlide
        }
        onClose={() => setDeleteSlideIds(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteSlideIds(null)}>
              {en.newDeck.cancel}
            </Button>
            <Button
              variant="danger"
              icon="delete"
              onClick={() => {
                if (deleteSlideIds) store.deleteSlides(deleteSlideIds);
                setDeleteSlideIds(null);
              }}
            >
              {en.editor.deleteSlide}
            </Button>
          </>
        }
      >
        <p className="dialog-copy">
          {deleteSlideIds
            ? en.editor.deleteSlidesBody(deleteSlideIds.length)
            : ""}
        </p>
      </Dialog>
    </div>
  );
}
