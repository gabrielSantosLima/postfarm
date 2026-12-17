import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import logoUrl from "../../assets/logo.svg";
import { Badge } from "../components/Badge";
import { Button, IconButton } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { Field, Select } from "../components/Field";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { createEditorStore, useEditorStore, type EditorStore } from "../editor/store";
import { en } from "../i18n/en";
import type { Deck } from "../model/types";
import { getDeck, putDeck } from "../persistence/decks";
import { refreshDeckThumbnails } from "../persistence/thumbnails";
import { renderSlideThumbnailDataUrl } from "../slides/thumbnail";
import { THEME_LIST, THEMES } from "../themes/themes";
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

  return <EditorWorkspace key={state.deck.id} initialDeck={state.deck} />;
}

const SAVE_DEBOUNCE_MS = 600;

function useAutosave(store: EditorStore) {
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
        await refreshDeckThumbnails(deckToSave, renderSlideThumbnailDataUrl);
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
  }, [store]);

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

function EditorWorkspace({ initialDeck }: { initialDeck: Deck }) {
  const { showToast } = useToast();
  const store = useMemo(() => createEditorStore(initialDeck), [initialDeck]);
  const state = useEditorStore(store);
  const { deck, activeSlideId } = state;
  const { flushNow } = useAutosave(store);
  const [deleteSlideId, setDeleteSlideId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState(deck.name);

  useEffect(() => {
    setNameDraft(deck.name);
  }, [deck.name]);

  const activeIndex = Math.max(
    0,
    deck.slides.findIndex((slide) => slide.id === activeSlideId),
  );
  const slideUrls = useMemo(
    () => deck.slides.map((_, index) => renderSlideThumbnailDataUrl(deck, index)),
    [deck],
  );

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
        <div className="spacer" />
        <Badge tone={saveBadge.tone}>{saveBadge.label}</Badge>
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
                return (
                  <li key={slide.id} className={`rail-item${active ? " active" : ""}`}>
                    <button
                      type="button"
                      className="rail-thumb"
                      aria-label={`${en.editor.slideLabel(index, deck.slides.length)}`}
                      aria-current={active ? "true" : undefined}
                      onClick={() => store.setActiveSlide(slide.id)}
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
            <div
              className={`stage-canvas stage-canvas-${deck.canvas.width === deck.canvas.height ? "square" : "portrait"}`}
            >
              {slideUrls[activeIndex] ? (
                <img src={slideUrls[activeIndex]} alt="" draggable={false} />
              ) : null}
            </div>
          </div>
        </main>

        <aside className="inspector" aria-label="Inspector">
          <div className="insp-tabs" role="tablist" aria-label="Inspector sections">
            {(
              [
                ["design", en.editor.designTab, "tune"],
                ["theme", en.editor.themeTab, "palette"],
                ["layers", en.editor.layersTab, "layers"],
              ] as const
            ).map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                className="insp-tab"
                aria-selected={state.inspectorTab === id}
                onClick={() => store.setInspectorTab(id)}
              >
                <Icon name={icon} size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div className="insp-body">
            {state.inspectorTab === "design" ? (
              <div className="insp-section">
                <p className="insp-title">{en.editor.designTab}</p>
                <p className="muted">{en.editor.designPlaceholder}</p>
              </div>
            ) : null}
            {state.inspectorTab === "theme" ? (
              <div className="insp-section">
                <Field label={en.editor.themeLabel} htmlFor="deckTheme">
                  <Select
                    id="deckTheme"
                    value={deck.themeId}
                    onChange={(event) =>
                      store.setTheme(event.target.value as Deck["themeId"])
                    }
                  >
                    {THEME_LIST.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="theme-swatches" aria-hidden="true">
                  {theme.swatches.map((swatch) => (
                    <span key={swatch} style={{ background: swatch }} />
                  ))}
                </div>
                <p className="muted">{theme.description}</p>
              </div>
            ) : null}
            {state.inspectorTab === "layers" ? (
              <div className="insp-section">
                <p className="insp-title">{en.editor.layersTab}</p>
                <p className="muted">{en.editor.layersPlaceholder}</p>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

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
