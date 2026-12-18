import { useState, type DragEvent, type MouseEvent as ReactMouseEvent } from "react";
import { Button, IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { en } from "../i18n/en";
import type { Deck } from "../model/types";

type DropPosition = "before" | "after";

type SlideOverviewProps = {
  deck: Deck;
  slideUrls: string[];
  slideLabels: string[];
  activeSlideId: string;
  selectedSlideIds: string[];
  onSelectSlide: (slideId: string, event: ReactMouseEvent) => void;
  onOpenSlide: (slideId: string) => void;
  onDuplicateSlide: (slideId: string) => void;
  onDeleteSlide: (slideId: string) => void;
  onAddSlide: () => void;
  onReorder: (draggedId: string, targetId: string, position: DropPosition) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onClearSelection: () => void;
};

export function SlideOverview({
  deck,
  slideUrls,
  slideLabels,
  activeSlideId,
  selectedSlideIds,
  onSelectSlide,
  onOpenSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onAddSlide,
  onReorder,
  onDuplicateSelected,
  onDeleteSelected,
  onClearSelection,
}: SlideOverviewProps) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    slideId: string;
    position: DropPosition;
  } | null>(null);

  function handleDrop(event: DragEvent, targetId: string) {
    event.preventDefault();
    const draggedId = dragId ?? event.dataTransfer.getData("text/plain");
    const position =
      dropTarget?.slideId === targetId ? dropTarget.position : "after";
    setDragId(null);
    setDropTarget(null);
    if (!draggedId || draggedId === targetId) return;
    onReorder(draggedId, targetId, position);
  }

  return (
    <div className="slide-overview">
      <div className="slide-overview-head">
        <div className="slide-overview-title">
          <p className="eyebrow">{en.editor.overviewEyebrow}</p>
          <h2>{en.editor.overviewTitle(deck.slides.length)}</h2>
          <p>{en.editor.overviewHint}</p>
        </div>
        <div className="slide-overview-actions">
          {selectedSlideIds.length > 1 ? (
            <div className="bulk-actions" role="group" aria-label={en.editor.bulkActions}>
              <span className="bulk-count">
                {en.editor.slidesSelected(selectedSlideIds.length)}
              </span>
              <IconButton
                icon="duplicate"
                label={en.editor.duplicateSelectedSlides}
                onClick={onDuplicateSelected}
              />
              <IconButton
                icon="delete"
                label={en.editor.deleteSelectedSlides}
                tone="danger"
                onClick={onDeleteSelected}
              />
              <IconButton
                icon="close"
                label={en.editor.clearSlideSelection}
                onClick={onClearSelection}
              />
            </div>
          ) : null}
          <Button variant="secondary" icon="add" onClick={onAddSlide}>
            {en.editor.addSlide}
          </Button>
        </div>
      </div>

      <div className="slide-overview-grid" role="list" aria-label={en.editor.overviewTitle(deck.slides.length)}>
        {deck.slides.map((slide, index) => {
          const active = slide.id === activeSlideId;
          const selected = selectedSlideIds.includes(slide.id);
          const dragging = dragId === slide.id;
          const isDropTarget = dropTarget?.slideId === slide.id && dragId !== slide.id;
          return (
            <article
              key={slide.id}
              role="listitem"
              className={[
                "overview-card",
                active ? "active" : "",
                selected ? "selected" : "",
                dragging ? "dragging" : "",
                isDropTarget ? `drop-${dropTarget.position}` : "",
              ]
                .filter(Boolean)
                .join(" ")}
              draggable
              onDragStart={(event) => {
                setDragId(slide.id);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", slide.id);
              }}
              onDragEnd={() => {
                setDragId(null);
                setDropTarget(null);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                const rect = event.currentTarget.getBoundingClientRect();
                const position: DropPosition =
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
              onDrop={(event) => handleDrop(event, slide.id)}
            >
              <button
                type="button"
                className="overview-thumb"
                aria-label={en.editor.slideLabel(index, deck.slides.length)}
                aria-current={active ? "true" : undefined}
                aria-pressed={selected}
                onClick={(event) => onSelectSlide(slide.id, event)}
                onDoubleClick={() => onOpenSlide(slide.id)}
              >
                <img src={slideUrls[index]} alt="" draggable={false} loading="lazy" decoding="async" />
                <span className="overview-number">{String(index + 1).padStart(2, "0")}</span>
                {selected ? (
                  <span className="overview-check" aria-hidden="true">
                    <Icon name="check" size={13} />
                  </span>
                ) : null}
              </button>
              <div className="overview-caption">
                <span className="overview-title" title={slideLabels[index] ?? ""}>
                  {String(index + 1).padStart(2, "0")} · {slideLabels[index] ?? en.editor.railLabelFallback}
                </span>
                <div className="overview-caption-actions">
                  <IconButton
                    icon="duplicate"
                    label={en.editor.duplicateSlide}
                    onClick={() => onDuplicateSlide(slide.id)}
                  />
                  <IconButton
                    icon="delete"
                    label={en.editor.deleteSlideShort}
                    tone="danger"
                    disabled={deck.slides.length <= 1}
                    onClick={() => onDeleteSlide(slide.id)}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
