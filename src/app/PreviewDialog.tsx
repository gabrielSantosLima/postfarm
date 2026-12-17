import { useEffect, useRef, useState } from "react";
import { IconButton } from "../components/Button";
import { en } from "../i18n/en";
import type { Deck } from "../model/types";
import { SlideView } from "../slides/SlideView";

type PreviewDialogProps = {
  deck: Deck;
  initialIndex: number;
  assetUrls: Record<string, string>;
  onClose: () => void;
};

export function PreviewDialog({
  deck,
  initialIndex,
  assetUrls,
  onClose,
}: PreviewDialogProps) {
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(initialIndex, 0), Math.max(deck.slides.length - 1, 0)),
  );
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<Element | null>(null);

  useEffect(() => {
    previousFocus.current = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      if (previousFocus.current instanceof HTMLElement) previousFocus.current.focus();
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((current) => Math.max(0, current - 1));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((current) => Math.min(deck.slides.length - 1, current + 1));
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [deck.slides.length, onClose]);

  const slide = deck.slides[index];
  if (!slide) return null;
  const progress = ((index + 1) / Math.max(deck.slides.length, 1)) * 100;

  return (
    <div
      className="preview-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="preview-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`${en.editor.previewTitle}: ${deck.name}`}
        tabIndex={-1}
        ref={dialogRef}
      >
        <div className="preview-head">
          <div className="preview-title">
            <span className="eyebrow">{en.editor.previewTitle}</span>
            <h2>{deck.name}</h2>
          </div>
          <IconButton icon="close" label={en.editor.previewClose} onClick={onClose} />
        </div>
        <div className="preview-progress" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="preview-stage">
          <SlideView
            deck={deck}
            slide={slide}
            slideIndex={index}
            assetUrls={assetUrls}
          />
        </div>
        <div className="preview-foot">
          <IconButton
            icon="chevronLeft"
            label={en.editor.previewPrev}
            disabled={index <= 0}
            onClick={() => setIndex((current) => Math.max(0, current - 1))}
          />
          <span className="preview-counter" aria-live="polite">
            {index + 1} / {deck.slides.length}
          </span>
          <IconButton
            icon="chevronRight"
            label={en.editor.previewNext}
            disabled={index >= deck.slides.length - 1}
            onClick={() => setIndex((current) => Math.min(deck.slides.length - 1, current + 1))}
          />
          <span className="preview-hint">← → navigate · Esc close</span>
        </div>
      </div>
    </div>
  );
}
