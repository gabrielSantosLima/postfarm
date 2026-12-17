import { createRoot } from "react-dom/client";
import { zipSync } from "fflate";
import { toPng } from "html-to-image";
import { loadDeckAssetDataUrls } from "../images/repository";
import { slugify } from "../lib/download";
import type { Deck } from "../model/types";
import { SlideView } from "../slides/SlideView";
import { THEMES } from "../themes/themes";
import { renderSlideCanvasBlob, waitForFonts } from "./canvasRenderer";

function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) throw new Error("Invalid image data.");
  const header = dataUrl.slice(0, comma);
  const body = dataUrl.slice(comma + 1);
  const mimeMatch = /^data:([^;]+)/.exec(header);
  const mime = mimeMatch?.[1] ?? "image/png";
  const binary = header.includes(";base64") ? atob(body) : decodeURIComponent(body);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mime });
}

async function measureBlob(blob: Blob): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Could not decode exported image."));
      image.src = url;
    });
    return { width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function hasMoreThanOneColor(blob: Blob): Promise<boolean> {
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bitmap.close();
      return true;
    }
    ctx.drawImage(bitmap, 0, 0, 32, 32);
    bitmap.close();
    const data = ctx.getImageData(0, 0, 32, 32).data;
    const colors = new Set<string>();
    for (let index = 0; index < data.length; index += 4) {
      colors.add(`${data[index]},${data[index + 1]},${data[index + 2]},${data[index + 3]}`);
      if (colors.size > 1) return true;
    }
    return colors.size > 1;
  } catch {
    return true;
  }
}

async function captureSlideWithDom(
  deck: Deck,
  slideIndex: number,
  scale: number,
  assetDataUrls: Record<string, string>,
): Promise<Blob> {
  const slide = deck.slides[slideIndex];
  if (!slide) throw new Error("Slide not found for export.");
  const theme = THEMES[deck.themeId];
  const { width, height } = deck.canvas;
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-100000px;top:0;width:${width}px;height:${height}px;pointer-events:none;overflow:hidden;z-index:-1;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    root.render(
      <SlideView
        deck={deck}
        slide={slide}
        slideIndex={slideIndex}
        assetUrls={assetDataUrls}
        width={width}
        height={height}
      />,
    );
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    await waitForFonts();
    const images = Array.from(host.querySelectorAll("img"));
    await Promise.all(
      images.map(async (image) => {
        try {
          await image.decode();
        } catch {
          // Missing assets render the placeholder; export still proceeds.
        }
      }),
    );
    const node = host.firstElementChild;
    if (!(node instanceof HTMLElement)) throw new Error("Slide renderer did not mount.");
    const dataUrl = await toPng(node, {
      width,
      height,
      pixelRatio: scale,
      cacheBust: false,
      backgroundColor: theme.bg,
      style: { transform: "none", margin: "0" },
    });
    const blob = dataUrlToBlob(dataUrl);
    const measured = await measureBlob(blob);
    if (
      Math.round(measured.width) !== Math.round(width * scale) ||
      Math.round(measured.height) !== Math.round(height * scale)
    ) {
      throw new Error(
        `Export dimensions mismatch: expected ${width * scale}×${height * scale}, got ${measured.width}×${measured.height}.`,
      );
    }
    if (!(await hasMoreThanOneColor(blob))) {
      throw new Error("Captured slide appears blank.");
    }
    return blob;
  } finally {
    root.unmount();
    host.remove();
  }
}

export type ExportStrategy = "auto" | "dom" | "canvas";

export async function exportSlidePng(
  deck: Deck,
  slideIndex: number,
  scale: number,
  assetDataUrls: Record<string, string>,
  strategy: ExportStrategy = "auto",
): Promise<Blob> {
  const slide = deck.slides[slideIndex];
  if (!slide) throw new Error("Slide not found for export.");
  if (strategy === "canvas") {
    return renderSlideCanvasBlob(deck, slide, slideIndex, assetDataUrls, scale);
  }
  try {
    return await captureSlideWithDom(deck, slideIndex, scale, assetDataUrls);
  } catch (error) {
    if (strategy === "dom") throw error;
    return renderSlideCanvasBlob(deck, slide, slideIndex, assetDataUrls, scale);
  }
}

export async function exportCurrentSlidePng(
  deck: Deck,
  slideIndex: number,
  scale: number,
  onProgress?: (current: number, total: number) => void,
): Promise<{ blob: Blob; filename: string }> {
  const assetDataUrls = await loadDeckAssetDataUrls(deck);
  onProgress?.(1, 1);
  const blob = await exportSlidePng(deck, slideIndex, scale, assetDataUrls);
  const filename = `${slugify(deck.name)}-${String(slideIndex + 1).padStart(2, "0")}.png`;
  return { blob, filename };
}

export async function exportAllSlidesZip(
  deck: Deck,
  scale: number,
  onProgress?: (current: number, total: number) => void,
): Promise<{ blob: Blob; filename: string }> {
  const assetDataUrls = await loadDeckAssetDataUrls(deck);
  const entries: Record<string, Uint8Array> = {};
  const baseName = slugify(deck.name);
  for (let index = 0; index < deck.slides.length; index += 1) {
    onProgress?.(index + 1, deck.slides.length);
    const png = await exportSlidePng(deck, index, scale, assetDataUrls);
    const filename = `${baseName}-${String(index + 1).padStart(2, "0")}.png`;
    entries[filename] = new Uint8Array(await png.arrayBuffer());
  }
  const zipped = zipSync(entries, { level: 0 });
  const blob = new Blob([zipped], { type: "application/zip" });
  return { blob, filename: `${baseName}.zip` };
}
