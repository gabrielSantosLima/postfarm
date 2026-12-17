import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import logoUrl from "../../assets/logo.svg";
import { Badge } from "../components/Badge";
import { Button, IconButton } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { Inspector } from "../editor/Inspector";
import { SlideStage } from "../editor/SlideStage";
import { createEditorStore, useEditorStore, type EditorStore } from "../editor/store";
import { ExportDialog } from "../export/ExportDialog";
import { en } from "../i18n/en";
import {
  collectAssetIds,
  loadDeckAssetUrls,
  revokeBlobUrls,
} from "../images/repository";
import type { Deck } from "../model/types";
import { getDeck, putDeck } from "../persistence/decks";
import { loadPreferences, savePreferences } from "../persistence/prefs";
import { refreshDeckThumbnails } from "../persistence/thumbnails";
import { renderSlideThumbnailDataUrl } from "../slides/thumbnail";
import { THEMES } from "../themes/themes";
import { PreviewDialog } from "./PreviewDialog";
import { navigate } from "./router";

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
        <div className="library-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <p>{en.editor.saving}</p>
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
  const [deleteSlideId, setDeleteSlideId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(deck.name);
  const [dragSlideId, setDragSlideId] = useState<string | null>(null);
  const [dragOverSlideId, setDragOverSlideId] = useState<string | null>(null);
  const assetKey = collectAssetIds(deck).join("|");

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
    function handleKeyDown(event: KeyboardEvent) {
      if (document.querySelector(".dialog-backdrop, .preview-backdrop")) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable) return;
        if (target.closest("input, textarea, select")) return;
      }
      const current = store.getState();
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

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
        store.duplicateSelected();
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
        store.selectAllElements();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (current.selectedElementIds.length > 0) {
          event.preventDefault();
          store.deleteSelected();
        }
        return;
      }
      if (event.key === "Escape") {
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
  }, [store, editingId]);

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

  function requestDeleteSlide(slideId: string) {
    if (deck.slides.length <= 1) {
      showToast("A carousel needs at least one slide.", "info");
      return;
    }
    setDeleteSlideId(slideId);
  }

  function handleSlideDrop(event: DragEvent, targetSlideId: string) {
    event.preventDefault();
    const draggedId = dragSlideId ?? event.dataTransfer.getData("text/plain");
    setDragOverSlideId(null);
    setDragSlideId(null);
    if (!draggedId || draggedId === targetSlideId) return;
    const targetIndex = deck.slides.findIndex((slide) => slide.id === targetSlideId);
    if (targetIndex < 0) return;
    store.moveSlide(draggedId, targetIndex);
  }

  const theme = THEMES[deck.themeId];
  const saveBadge =
    state.saveStatus === "saved"
      ? { tone: "accent" as const, label: en.editor.saved }
      : state.saveStatus === "saving"
        ? { tone: "neutral" as const, label: en.editor.saving }
        : { tone: "danger" as const, label: en.editor.saveError };

  return (
    <div className="editor-shell">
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
            disabled={state.history.past.length === 0}
            onClick={() => store.undo()}
          />
          <IconButton
            icon="redo"
            label={en.editor.redo}
            disabled={state.history.future.length === 0}
            onClick={() => store.redo()}
          />
        </div>
        <div className="spacer" />
        <Badge tone={saveBadge.tone}>{saveBadge.label}</Badge>
        <div className="topbar-actions">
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

      <div className="editor-body">
        <aside className="slide-rail" aria-label={en.editor.slides}>
          <div className="rail-head">
            <span>
              <Icon name="slides" size={14} />
              {en.editor.slides}
            </span>
            <IconButton
              icon="add"
              label={en.editor.addSlide}
              onClick={() => store.addSlide("statement")}
            />
          </div>
          <div className="rail-scroll">
            <ol className="rail-list">
              {deck.slides.map((slide, index) => {
                const active = slide.id === activeSlideId;
                const dropTarget = dragOverSlideId === slide.id && dragSlideId !== slide.id;
                return (
                  <li
                    key={slide.id}
                    className={[
                      "rail-item",
                      active ? "active" : "",
                      dropTarget ? "drop-target" : "",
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
                      setDragOverSlideId(null);
                    }}
                    onDragOver={(event) => {
                      if (!dragSlideId && !event.dataTransfer.types.includes("text/plain")) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      if (dragOverSlideId !== slide.id) setDragOverSlideId(slide.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverSlideId === slide.id) setDragOverSlideId(null);
                    }}
                    onDrop={(event) => handleSlideDrop(event, slide.id)}
                  >
                    <button
                      type="button"
                      className="rail-thumb"
                      aria-label={en.editor.slideLabel(index, deck.slides.length)}
                      aria-current={active ? "true" : undefined}
                      onClick={() => {
                        setEditingId(null);
                        store.setActiveSlide(slide.id);
                      }}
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
                      <span className="rail-number">{index + 1}</span>
                      <img src={slideUrls[index]} alt="" draggable={false} />
                    </button>
                    <div className="rail-item-actions">
                      <IconButton
                        icon="duplicate"
                        label={en.editor.duplicateSlide}
                        onClick={() => store.duplicateSlide(slide.id)}
                      />
                      <IconButton
                        icon="delete"
                        label={en.editor.deleteSlide}
                        tone="danger"
                        disabled={deck.slides.length <= 1}
                        onClick={() => requestDeleteSlide(slide.id)}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        <main className="editor-stage">
          <div className="stage-toolbar">
            <span>{en.editor.slideLabel(activeIndex, deck.slides.length)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {deck.canvas.width} × {deck.canvas.height}
            </span>
            <span className="spacer" />
            <span className="stage-theme">{theme.name}</span>
          </div>
          <div className="stage-scroll">
            {activeSlide ? (
              <div
                className="stage-frame"
                style={{
                  ["--canvas-ratio" as string]: `${deck.canvas.width / deck.canvas.height}`,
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
        </main>

        <Inspector store={store} state={state} />
      </div>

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

      <Dialog
        open={deleteSlideId !== null}
        title={en.editor.deleteSlide}
        onClose={() => setDeleteSlideId(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteSlideId(null)}>
              {en.newDeck.cancel}
            </Button>
            <Button
              variant="danger"
              icon="delete"
              onClick={() => {
                if (deleteSlideId) store.deleteSlide(deleteSlideId);
                setDeleteSlideId(null);
              }}
            >
              {en.editor.deleteSlide}
            </Button>
          </>
        }
      >
        <p className="dialog-copy">
          {en.editor.slideLabel(
            Math.max(0, deck.slides.findIndex((slide) => slide.id === deleteSlideId)),
            deck.slides.length,
          )}
        </p>
      </Dialog>
    </div>
  );
}
