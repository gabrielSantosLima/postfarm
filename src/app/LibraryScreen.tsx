import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import logoUrl from "../../assets/logo.svg";
import { Badge } from "../components/Badge";
import { Button, IconButton } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { Field, TextInput } from "../components/Field";
import { Icon } from "../components/Icon";
import { useToast } from "../components/Toast";
import { exportPostfarmBlob, importPostfarmBlob } from "../files/postfarm";
import { en } from "../i18n/en";
import {
  collectAssetIds,
  createAssetId,
  loadDeckAssetDataUrls,
  pruneUnusedAssets,
} from "../images/repository";
import { downloadBlob, slugify } from "../lib/download";
import { uid } from "../lib/id";
import {
  CANVAS_SIZES,
  cloneDeck,
  createDeck,
  type CanvasChoice,
} from "../model/decks";
import type { Deck } from "../model/types";
import { getAsset } from "../persistence/assets";
import { writeDeckWithAssets } from "../persistence/db";
import { deleteDeck, getDeck, listDecks, putDeck } from "../persistence/decks";
import { ensureSampleDeck } from "../persistence/seed";
import { deleteDeckThumbnails, refreshDeckThumbnails } from "../persistence/thumbnails";
import { renderSlideThumbnailDataUrl } from "../slides/thumbnail";
import { navigate } from "./router";

type DeckCard = {
  deck: Deck;
  coverUrl: string | null;
  missingCount: number;
};

const dateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function relativeUpdated(iso: string): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const diff = Math.max(0, Date.now() - time);
  if (diff < 60_000) return en.library.updatedJustNow;
  if (diff < 3_600_000) return en.library.updatedMinutesAgo(Math.floor(diff / 60_000));
  if (diff < 86_400_000) return en.library.updatedHoursAgo(Math.floor(diff / 3_600_000));
  if (diff < 7 * 86_400_000) {
    return en.library.updatedDaysAgo(Math.floor(diff / 86_400_000));
  }
  return dateFormatter.format(new Date(iso));
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return en.library.loadError;
}

export function LibraryScreen() {
  const { showToast } = useToast();
  const [cards, setCards] = useState<DeckCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Deck | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Deck | null>(null);
  const [importing, setImporting] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"updated" | "name">("updated");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [dragOver, setDragOver] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const refreshThumbnailsForDeck = useCallback(async (deck: Deck) => {
    const dataUrls = await loadDeckAssetDataUrls(deck);
    return refreshDeckThumbnails(deck, (targetDeck, index) =>
      renderSlideThumbnailDataUrl(targetDeck, index, dataUrls),
    );
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      await ensureSampleDeck();
      const decks = await listDecks();
      const loadedCards = await Promise.all(
        decks.map(async (deck) => {
          const dataUrls = await loadDeckAssetDataUrls(deck);
          const urls = await refreshDeckThumbnails(deck, (targetDeck, index) =>
            renderSlideThumbnailDataUrl(targetDeck, index, dataUrls),
          );
          const missingCount = collectAssetIds(deck).length - Object.keys(dataUrls).length;
          return { deck, coverUrl: urls[0] ?? null, missingCount };
        }),
      );
      setCards(loadedCards);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  const initialLoadRef = useRef(false);
  useEffect(() => {
    if (initialLoadRef.current) return;
    initialLoadRef.current = true;
    void loadLibrary();
  }, [loadLibrary]);

  async function handleCreate(name: string, canvas: CanvasChoice) {
    try {
      const deck = createDeck(name, canvas);
      await putDeck(deck);
      await refreshThumbnailsForDeck(deck);
      setCreateOpen(false);
      showToast(en.toast.deckCreated, "success");
      navigate({ name: "editor", deckId: deck.id });
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function handleRename(deck: Deck, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (trimmed === deck.name) {
      setRenameTarget(null);
      return;
    }
    try {
      const updated: Deck = { ...deck, name: trimmed, updatedAt: new Date().toISOString() };
      await putDeck(updated);
      setRenameTarget(null);
      showToast(en.toast.deckRenamed, "success");
      await loadLibrary();
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function handleDuplicate(deck: Deck) {
    try {
      const copy = cloneDeck(deck);
      await putDeck(copy);
      await refreshThumbnailsForDeck(copy);
      showToast(en.toast.deckDuplicated, "success");
      await loadLibrary();
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  async function handleExportFile(deck: Deck) {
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

  async function handleImportFile(file: File) {
    setImporting(true);
    try {
      const { deck, assets } = await importPostfarmBlob(file);
      const collision = await getDeck(deck.id);
      const timestamp = new Date().toISOString();
      const assetIdMap = new Map<string, string>();
      const assetsToWrite = [];
      for (const asset of assets) {
        let nextId = asset.id;
        if (await getAsset(asset.id)) {
          nextId = createAssetId();
          assetIdMap.set(asset.id, nextId);
        }
        assetsToWrite.push({ ...asset, id: nextId });
      }
      const remappedSlides = assetIdMap.size
        ? deck.slides.map((slide) => ({
            ...slide,
            elements: slide.elements.map((element) =>
              element.type === "image" && assetIdMap.has(element.assetId)
                ? { ...element, assetId: assetIdMap.get(element.assetId) ?? element.assetId }
                : element,
            ),
          }))
        : deck.slides;
      const deckToSave: Deck = {
        ...deck,
        slides: remappedSlides,
        ...(collision ? { id: uid("deck"), createdAt: timestamp, updatedAt: timestamp } : {}),
      };
      await writeDeckWithAssets(deckToSave, assetsToWrite);
      await refreshThumbnailsForDeck(deckToSave);
      showToast(en.toast.importDone, "success");
      await loadLibrary();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      showToast(
        message ? `${en.toast.importFailed} ${message}` : en.toast.importFailed,
        "error",
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleDelete(deck: Deck) {
    try {
      await deleteDeck(deck.id);
      await deleteDeckThumbnails(deck.id);
      const remainingDecks = await listDecks();
      await pruneUnusedAssets(remainingDecks);
      setDeleteTarget(null);
      showToast(en.toast.deckDeleted, "success");
      await loadLibrary();
    } catch (error) {
      showToast(errorMessage(error), "error");
    }
  }

  const visibleCards = [...cards]
    .filter(({ deck }) => deck.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => {
      if (sortBy === "name") return a.deck.name.localeCompare(b.deck.name);
      return b.deck.updatedAt.localeCompare(a.deck.updatedAt);
    });

  return (
    <div
      className="library-page"
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragOver(true);
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setDragOver(false);
        }
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragOver(false);
        const file = event.dataTransfer.files?.[0];
        if (!file) return;
        if (!file.name.toLowerCase().endsWith(".postfarm")) {
          showToast(en.toast.importFailed, "error");
          return;
        }
        void handleImportFile(file);
      }}
    >
      <header className="library-header">
        <div className="library-brand">
          <img src={logoUrl} alt="" className="brand-mark" width={34} height={34} />
          <div>
            <p className="eyebrow">{en.library.eyebrow}</p>
            <h1>{en.library.title}</h1>
          </div>
        </div>
        <div className="library-actions">
          <input
            ref={importInputRef}
            type="file"
            accept=".postfarm,application/zip"
            className="visually-hidden"
            aria-label={en.library.importFile}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void handleImportFile(file);
            }}
          />
          <Button
            variant="secondary"
            icon="upload"
            disabled={importing}
            onClick={() => importInputRef.current?.click()}
          >
            {importing ? en.library.importing : en.library.importFile}
          </Button>
          <Button variant="primary" icon="add" onClick={() => setCreateOpen(true)}>
            {en.library.newCarousel}
          </Button>
        </div>
      </header>

      <main className="library-scroll">
        <p className="library-subtitle">{en.library.subtitle}</p>

        {loading ? (
          <div className="skeleton-grid" role="status" aria-label={en.library.loading}>
            {[0, 1, 2].map((item) => (
              <div key={item} className="skeleton-card" aria-hidden="true">
                <div className="skeleton-cover" />
                <div className="skeleton-lines">
                  <div className="skeleton-line" />
                  <div className="skeleton-line short" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="library-state library-state-error" role="alert">
            <Icon name="warning" size={28} />
            <h2>{en.library.loadError}</h2>
            <p>{loadError}</p>
            <Button variant="secondary" icon="undo" onClick={() => void loadLibrary()}>
              {en.library.retry}
            </Button>
          </div>
        ) : cards.length === 0 ? (
          <div className="library-state">
            <Icon name="slides" size={32} />
            <h2>{en.library.emptyTitle}</h2>
            <p>{en.library.emptyBody}</p>
            <Button variant="primary" icon="add" onClick={() => setCreateOpen(true)}>
              {en.library.newCarousel}
            </Button>
          </div>
        ) : (
          <>
            <div className="library-toolbar">
              <label className="search-wrap">
                <Icon name="search" size={15} />
                <input
                  className="input"
                  type="search"
                  value={query}
                  placeholder={en.library.searchPlaceholder}
                  aria-label={en.library.searchLabel}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div className="spacer" />
              <select
                className="input select"
                aria-label={en.library.sortLabel}
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as "updated" | "name")}
              >
                <option value="updated">{en.library.sortUpdated}</option>
                <option value="name">{en.library.sortName}</option>
              </select>
              <div className="view-toggle" role="group" aria-label={en.library.viewLabel}>
                <IconButton
                  icon="gridView"
                  label={en.library.gridView}
                  aria-pressed={view === "grid"}
                  onClick={() => setView("grid")}
                />
                <IconButton
                  icon="list"
                  label={en.library.listView}
                  aria-pressed={view === "list"}
                  onClick={() => setView("list")}
                />
              </div>
            </div>

            {visibleCards.length === 0 ? (
              <div className="library-state">
                <Icon name="search" size={28} />
                <h2>{en.library.noMatchesTitle}</h2>
                <p>{en.library.noMatchesBody}</p>
                <Button variant="secondary" onClick={() => setQuery("")}>
                  {en.library.clearSearch}
                </Button>
              </div>
            ) : (
              <section
                className={`deck-grid${view === "list" ? " list-view" : ""}`}
                aria-label={en.library.title}
              >
                {visibleCards.map(({ deck, coverUrl, missingCount }) => (
                  <article className="deck-card" key={deck.id}>
                <button
                  type="button"
                  className="deck-cover"
                  aria-label={`${en.library.open} ${deck.name}`}
                  onClick={() => navigate({ name: "editor", deckId: deck.id })}
                >
                  {coverUrl ? (
                    <img src={coverUrl} alt="" draggable={false} loading="lazy" decoding="async" />
                  ) : (
                    <span className="deck-cover-empty">
                      <Icon name="slides" size={28} />
                    </span>
                  )}
                </button>
                <div className="deck-meta">
                  <div className="deck-meta-head">
                    <h2 className="deck-name" title={deck.name}>
                      {deck.name}
                    </h2>
                    <div className="deck-badges">
                      {missingCount > 0 ? (
                        <Badge tone="warning">{en.library.missingImage}</Badge>
                      ) : null}
                      <Badge>{deck.canvas.width === deck.canvas.height ? "1:1" : "4:5"}</Badge>
                    </div>
                  </div>
                  <p className="deck-sub">
                    {en.library.slides(deck.slides.length)} · {en.library.updated}{" "}
                    {relativeUpdated(deck.updatedAt)}
                  </p>
                  <div className="deck-actions" aria-label={en.library.cardActions}>
                    <IconButton
                      icon="edit"
                      label={en.library.rename}
                      onClick={() => setRenameTarget(deck)}
                    />
                    <IconButton
                      icon="duplicate"
                      label={en.library.duplicate}
                      onClick={() => void handleDuplicate(deck)}
                    />
                    <IconButton
                      icon="download"
                      label={en.library.exportFile}
                      onClick={() => void handleExportFile(deck)}
                    />
                    <IconButton
                      icon="delete"
                      label={en.library.delete}
                      tone="danger"
                      onClick={() => setDeleteTarget(deck)}
                    />
                  </div>
                </div>
              </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>

      {dragOver ? (
        <div className="library-drop-overlay">
          <div className="library-drop-panel">
            <Icon name="upload" size={28} />
            <span>{en.library.dropImport}</span>
          </div>
        </div>
      ) : null}

      <NewDeckDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={(name, canvas) => void handleCreate(name, canvas)}
      />
      <RenameDeckDialog
        deck={renameTarget}
        onClose={() => setRenameTarget(null)}
        onSave={(deck, name) => void handleRename(deck, name)}
      />
      <Dialog
        open={deleteTarget !== null}
        title={en.deleteDeck.title}
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              {en.deleteDeck.cancel}
            </Button>
            <Button
              variant="danger"
              icon="delete"
              onClick={() => {
                if (deleteTarget) void handleDelete(deleteTarget);
              }}
            >
              {en.deleteDeck.confirm}
            </Button>
          </>
        }
      >
        <p className="dialog-copy">
          {deleteTarget ? en.deleteDeck.body(deleteTarget.name) : ""}
        </p>
      </Dialog>
    </div>
  );
}

function NewDeckDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, canvas: CanvasChoice) => void;
}) {
  const [name, setName] = useState("");
  const [canvas, setCanvas] = useState<CanvasChoice>("4:5");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setCanvas("4:5");
      setError(null);
    }
  }, [open]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError(en.newDeck.nameRequired);
      return;
    }
    onCreate(name, canvas);
  }

  return (
    <Dialog
      open={open}
      title={en.newDeck.title}
      description={en.newDeck.description}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {en.newDeck.cancel}
          </Button>
          <Button variant="primary" icon="add" type="submit" form="newDeckForm">
            {en.newDeck.create}
          </Button>
        </>
      }
    >
      <form id="newDeckForm" onSubmit={submit} noValidate>
        <Field label={en.newDeck.nameLabel} htmlFor="newDeckName" error={error ?? undefined}>
          <TextInput
            id="newDeckName"
            value={name}
            invalid={Boolean(error)}
            placeholder={en.newDeck.namePlaceholder}
            maxLength={120}
            autoComplete="off"
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
          />
        </Field>
        <fieldset className="size-fieldset">
          <legend className="field-label">{en.newDeck.sizeLabel}</legend>
          <div className="size-options">
            {(Object.keys(CANVAS_SIZES) as CanvasChoice[]).map((choice) => {
              const size = CANVAS_SIZES[choice];
              const selected = canvas === choice;
              return (
                <label key={choice} className={`size-option${selected ? " selected" : ""}`}>
                  <input
                    type="radio"
                    name="canvasSize"
                    value={choice}
                    checked={selected}
                    onChange={() => setCanvas(choice)}
                  />
                  <span
                    className={`size-preview size-preview-${choice === "4:5" ? "portrait" : "square"}`}
                    aria-hidden="true"
                  />
                  <span className="size-text">
                    <strong>{choice === "4:5" ? en.newDeck.size45 : en.newDeck.size11}</strong>
                    <small>
                      {size.width} × {size.height}
                    </small>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}

function RenameDeckDialog({
  deck,
  onClose,
  onSave,
}: {
  deck: Deck | null;
  onClose: () => void;
  onSave: (deck: Deck, name: string) => void;
}) {
  const [name, setName] = useState("");

  useEffect(() => {
    if (deck) setName(deck.name);
  }, [deck]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!deck || !name.trim()) return;
    onSave(deck, name);
  }

  return (
    <Dialog
      open={deck !== null}
      title={en.renameDeck.title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {en.renameDeck.cancel}
          </Button>
          <Button
            variant="primary"
            icon="check"
            type="submit"
            form="renameDeckForm"
            disabled={!name.trim()}
          >
            {en.renameDeck.save}
          </Button>
        </>
      }
    >
      <form id="renameDeckForm" onSubmit={submit}>
        <Field label={en.renameDeck.nameLabel} htmlFor="renameDeckName">
          <TextInput
            id="renameDeckName"
            value={name}
            maxLength={120}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  );
}
