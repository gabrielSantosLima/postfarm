import { useEffect, useState } from "react";
import { Button } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { useToast } from "../components/Toast";
import { en } from "../i18n/en";
import { downloadBlob } from "../lib/download";
import type { Deck } from "../model/types";
import {
  exportAllSlidesZip,
  exportCurrentSlidePng,
} from "./exportDeck";

type ExportDialogProps = {
  open: boolean;
  deck: Deck;
  activeSlideId: string;
  onClose: () => void;
};

type ExportRange = "current" | "all";

export function ExportDialog({ open, deck, activeSlideId, onClose }: ExportDialogProps) {
  const { showToast } = useToast();
  const [scale, setScale] = useState<1 | 2>(1);
  const [range, setRange] = useState<ExportRange>("current");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeIndex = Math.max(
    0,
    deck.slides.findIndex((slide) => slide.id === activeSlideId),
  );

  useEffect(() => {
    if (!open) return;
    setScale(1);
    setRange("current");
    setBusy(false);
    setProgress(null);
    setError(null);
  }, [open]);

  const outputWidth = deck.canvas.width * scale;
  const outputHeight = deck.canvas.height * scale;

  async function handleExport() {
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      const result =
        range === "current"
          ? await exportCurrentSlidePng(deck, activeIndex, scale, (current, total) =>
              setProgress({ current, total }),
            )
          : await exportAllSlidesZip(deck, scale, (current, total) =>
              setProgress({ current, total }),
            );
      downloadBlob(result.blob, result.filename);
      showToast(en.toast.exportDone, "success");
      onClose();
    } catch (exportError) {
      const message =
        exportError instanceof Error && exportError.message
          ? exportError.message
          : en.toast.exportFailed;
      setError(message);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  function handleClose() {
    if (!busy) onClose();
  }

  return (
    <Dialog
      open={open}
      title={en.editor.exportTitle}
      description={en.editor.exportDescription}
      onClose={handleClose}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={handleClose}>
            {en.editor.exportCancel}
          </Button>
          <Button
            variant="primary"
            icon="download"
            disabled={busy}
            onClick={() => void handleExport()}
          >
            {busy ? en.editor.exporting : en.editor.exportConfirm}
          </Button>
        </>
      }
    >
      <div className="export-options">
        <fieldset className="export-group">
          <legend className="export-group-label">{en.editor.exportScale}</legend>
          <div className="export-choice-grid">
            {([1, 2] as const).map((value) => (
              <label
                key={value}
                className={`export-choice${scale === value ? " selected" : ""}`}
              >
                <input
                  type="radio"
                  name="exportScale"
                  value={value}
                  checked={scale === value}
                  disabled={busy}
                  onChange={() => setScale(value)}
                />
                <strong>{value === 1 ? en.editor.exportScale1 : en.editor.exportScale2}</strong>
                <small>
                  {deck.canvas.width * value} × {deck.canvas.height * value}
                </small>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="export-group">
          <legend className="export-group-label">{en.editor.exportRange}</legend>
          <div className="export-choice-grid">
            <label className={`export-choice${range === "current" ? " selected" : ""}`}>
              <input
                type="radio"
                name="exportRange"
                value="current"
                checked={range === "current"}
                disabled={busy}
                onChange={() => setRange("current")}
              />
              <strong>{en.editor.exportRangeCurrent}</strong>
              <small>{en.editor.exportCurrentDetail(activeIndex + 1)}</small>
            </label>
            <label className={`export-choice${range === "all" ? " selected" : ""}`}>
              <input
                type="radio"
                name="exportRange"
                value="all"
                checked={range === "all"}
                disabled={busy}
                onChange={() => setRange("all")}
              />
              <strong>{en.editor.exportRangeAll}</strong>
              <small>{en.editor.exportAllDetail(deck.slides.length)}</small>
            </label>
          </div>
        </fieldset>
      </div>

      {error ? (
        <div className="export-status error" role="alert">
          {en.editor.exportError}: {error}
        </div>
      ) : (
        <div className="export-status" role="status">
          {busy && progress ? (
            <div className="export-progress">
              <span className="spinner" aria-hidden="true" />
              <span>{en.editor.exportProgress(progress.current, progress.total)}</span>
            </div>
          ) : (
            <span>{en.editor.exportOutput(outputWidth, outputHeight)}</span>
          )}
        </div>
      )}
    </Dialog>
  );
}
