import type { ChartElement, Deck, Slide, SlideElement, TextElement } from "../model/types";
import { THEMES, type ThemeTokens } from "../themes/themes";

export type CanvasImageMap = Record<string, HTMLImageElement>;

function resolveColor(value: string | undefined, theme: ThemeTokens, fallback: string): string {
  if (!value) return fallback;
  if (value === "text" || value === "ink") return theme.text;
  if (value === "accent") return theme.accent;
  if (value === "accent2") return theme.accent2;
  if (value === "muted") return theme.muted;
  if (value === "mist") return theme.border;
  return value;
}

function resolveFill(value: string | undefined, theme: ThemeTokens): string {
  if (!value) return theme.accent;
  if (value === "accent") return theme.accent;
  if (value === "accent2") return theme.accent2;
  if (value === "mist") return theme.border;
  if (value === "ink" || value === "text") return theme.text;
  return value;
}

function defaultTextColor(preset: TextElement["preset"], theme: ThemeTokens): string {
  if (preset === "pill") return theme.bg;
  if (preset === "kicker" || preset === "stat") return theme.accent;
  if (preset === "subtitle" || preset === "caption" || preset === "body" || preset === "page") {
    return theme.muted;
  }
  return theme.text;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && ctx.measureText(candidate).width > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  element: TextElement,
  deck: Deck,
  theme: ThemeTokens,
  slideIndex: number,
  slideCount: number,
) {
  const W = deck.canvas.width;
  const x = (element.x / 100) * W;
  const y = (element.y / 100) * deck.canvas.height;
  const w = (element.w / 100) * W;
  const h = (element.h / 100) * deck.canvas.height;
  if (element.preset === "pill") {
    roundRectPath(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
  }

  const text =
    element.preset === "page"
      ? `${String(slideIndex + 1).padStart(2, "0")} / ${String(slideCount).padStart(2, "0")}`
      : element.text;
  if (!text) return;

  const fontSize =
    element.preset === "kicker" || element.preset === "page"
      ? Math.max(element.fontSize * W, 12)
      : element.fontSize * W;
  const displaySerif =
    theme.display === "serif" &&
    (element.preset === "title" || element.preset === "quote" || element.preset === "stat");
  const family =
    element.preset === "page"
      ? '"IBM Plex Mono", monospace'
      : displaySerif
        ? '"Fraunces", Georgia, serif'
        : 'Inter, system-ui, sans-serif';
  const weight =
    element.preset === "title" ||
    element.preset === "kicker" ||
    element.preset === "pill" ||
    element.preset === "stat"
      ? 800
      : element.preset === "quote"
        ? 600
        : element.preset === "page"
          ? 700
          : 400;
  const color = element.color
    ? resolveColor(element.color, theme, theme.text)
    : defaultTextColor(element.preset, theme);

  ctx.save();
  ctx.font = `${weight} ${fontSize}px ${family}`;
  if ("letterSpacing" in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      element.preset === "kicker" ? `${fontSize * 0.12}px` : "0px";
  }
  ctx.fillStyle = color;
  const content = element.preset === "kicker" ? text.toUpperCase() : text;

  if (element.preset === "pill") {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(content, x + w / 2, y + h / 2 + fontSize * 0.04, w);
    ctx.restore();
    return;
  }

  const lineHeightFactor: Record<string, number> = {
    title: 1.02,
    quote: 1.05,
    kicker: 1.2,
    page: 1.2,
    body: 1.65,
    subtitle: 1.35,
    caption: 1.35,
    stat: 1.0,
  };
  const lineHeight = fontSize * (lineHeightFactor[element.preset] ?? 1.2);
  const align = element.align === "center" ? "center" : element.align === "right" ? "right" : "left";
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  const anchorX = align === "center" ? x + w / 2 : align === "right" ? x + w : x;
  const lines = wrapLines(ctx, content, w);
  lines.forEach((line, index) => {
    ctx.fillText(line, anchorX, y + index * lineHeight, w);
  });
  ctx.restore();
}

function drawChart(
  ctx: CanvasRenderingContext2D,
  element: ChartElement,
  deck: Deck,
  theme: ThemeTokens,
) {
  const W = deck.canvas.width;
  const H = deck.canvas.height;
  const x = (element.x / 100) * W;
  const y = (element.y / 100) * H;
  const w = (element.w / 100) * W;
  const h = (element.h / 100) * H;
  const values = element.values.map(Number).filter((value) => Number.isFinite(value));
  const labels = element.labels;
  let top = y;
  if (element.title) {
    const titleSize = W * 0.018;
    ctx.font = `800 ${titleSize}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(element.title, x, y, w);
    top = y + titleSize * 1.45;
  }
  const labelHeight = element.chart === "stat" ? 0 : W * 0.022;
  const chartBottom = y + h - labelHeight;
  const chartH = Math.max(1, chartBottom - top);

  if (element.chart === "stat") {
    const value = values[0] ?? 0;
    const size = Math.min(W * 0.13, chartH * 0.75);
    ctx.font = `800 ${size}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${value}%`, x, top + chartH / 2 - size * 0.08);
    if (labels[0]) {
      ctx.font = `400 ${W * 0.016}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = theme.muted;
      ctx.textBaseline = "top";
      ctx.fillText(labels[0], x, top + chartH / 2 + size * 0.42);
    }
    return;
  }

  const max = Math.max(...values.map((value) => Math.max(0, value)), 1);
  if (element.chart === "bar") {
    const count = Math.max(values.length, 1);
    const slot = w / count;
    const barWidth = Math.max(slot * 0.72, 1);
    ctx.fillStyle = theme.border;
    ctx.fillRect(x, chartBottom, w, Math.max(W * 0.0015, 1));
    values.forEach((value, index) => {
      const barH = (Math.max(0, value) / max) * chartH * 0.92;
      ctx.fillStyle = theme.chart[index % theme.chart.length] ?? theme.accent;
      const bx = x + slot * index + (slot - barWidth) / 2;
      roundRectPath(ctx, bx, chartBottom - barH, barWidth, barH, Math.min(barWidth * 0.12, 10));
      ctx.fill();
    });
  } else if (element.chart === "line") {
    const min = Math.min(...values, 0);
    const range = max - min || 1;
    const points = values.map((value, index) => {
      const px = values.length === 1 ? x + w / 2 : x + (index / (values.length - 1)) * w;
      const py = chartBottom - ((value - min) / range) * chartH * 0.85;
      return { x: px, y: py };
    });
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = Math.max(W * 0.0015, 1);
    ctx.beginPath();
    ctx.moveTo(x, chartBottom);
    ctx.lineTo(x + w, chartBottom);
    ctx.stroke();
    if (points.length > 0) {
      ctx.strokeStyle = theme.chart[0] ?? theme.accent;
      ctx.lineWidth = Math.max(W * 0.0045, 2);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.stroke();
      ctx.fillStyle = theme.chart[1] ?? theme.accent2;
      for (const point of points) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, Math.max(W * 0.0035, 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (element.chart === "donut") {
    const total = values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
    const radius = Math.min(w, chartH) * 0.36;
    const cx = x + w / 2;
    const cy = top + chartH / 2;
    let start = -Math.PI / 2;
    ctx.lineWidth = radius * 0.5;
    ctx.strokeStyle = theme.border;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    values.forEach((value, index) => {
      const fraction = Math.max(0, value) / total;
      if (fraction <= 0) return;
      const end = start + fraction * Math.PI * 2;
      ctx.strokeStyle = theme.chart[index % theme.chart.length] ?? theme.accent;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, start, end);
      ctx.stroke();
      start = end;
    });
    const first = Math.max(0, values[0] ?? 0);
    ctx.fillStyle = theme.text;
    ctx.font = `800 ${radius * 0.5}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${Math.round((first / total) * 100)}%`, cx, cy);
  }

  if (labels.length > 0) {
    ctx.fillStyle = theme.muted;
    ctx.font = `400 ${W * 0.011}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = "bottom";
    const slots = Math.max(labels.length, 1);
    const slot = w / slots;
    labels.forEach((label, index) => {
      ctx.textAlign = "center";
      ctx.fillText(label, x + slot * index + slot / 2, y + h, slot);
    });
  }
}

function drawImageElement(
  ctx: CanvasRenderingContext2D,
  element: Extract<SlideElement, { type: "image" }>,
  deck: Deck,
  theme: ThemeTokens,
  images: CanvasImageMap,
) {
  const W = deck.canvas.width;
  const H = deck.canvas.height;
  const x = (element.x / 100) * W;
  const y = (element.y / 100) * H;
  const w = (element.w / 100) * W;
  const h = (element.h / 100) * H;
  const radius = element.radius ?? 0;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  const image = images[element.assetId];
  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    const fx = element.focalPoint?.x ?? 0.5;
    const fy = element.focalPoint?.y ?? 0.5;
    if (element.fit === "contain") {
      const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight);
      const dw = image.naturalWidth * scale;
      const dh = image.naturalHeight * scale;
      ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    } else {
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
      const sw = w / scale;
      const sh = h / scale;
      const sx = (image.naturalWidth - sw) * fx;
      const sy = (image.naturalHeight - sh) * fy;
      ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
    }
  } else {
    const gradient = ctx.createLinearGradient(x, y, x + w, y + h);
    gradient.addColorStop(0, theme.accent);
    gradient.addColorStop(1, theme.accent2);
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = theme.bg;
    ctx.font = `700 ${W * 0.018}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Image", x + w / 2, y + h / 2);
  }
  ctx.restore();
}

export function drawSlideToCanvas(
  deck: Deck,
  slide: Slide,
  slideIndex: number,
  images: CanvasImageMap,
  scale: number,
): HTMLCanvasElement {
  const theme = THEMES[deck.themeId];
  const W = deck.canvas.width;
  const H = deck.canvas.height;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available.");
  ctx.scale(scale, scale);
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);
  if (theme.id === "mint") {
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    const step = W * 0.05;
    for (let gx = 0; gx <= W; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (let gy = 0; gy <= H; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }
  }

  for (const element of slide.elements) {
    if (element.visible === false) continue;
    ctx.save();
    const opacity = element.opacity ?? 1;
    ctx.globalAlpha = opacity;
    if (element.rotation) {
      const cx = ((element.x + element.w / 2) / 100) * W;
      const cy = ((element.y + element.h / 2) / 100) * H;
      ctx.translate(cx, cy);
      ctx.rotate((element.rotation * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }

    if (element.type === "shape") {
      const x = (element.x / 100) * W;
      const y = (element.y / 100) * H;
      const w = (element.w / 100) * W;
      const h = (element.h / 100) * H;
      ctx.fillStyle = resolveFill(element.fill, theme);
      if (element.shape === "circle") {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        roundRectPath(ctx, x, y, w, h, element.radius ?? 0);
        ctx.fill();
      }
    } else if (element.type === "image") {
      drawImageElement(ctx, element, deck, theme, images);
    } else if (element.type === "chart") {
      drawChart(ctx, element, deck, theme);
    } else {
      drawText(ctx, element, deck, theme, slideIndex, deck.slides.length);
    }
    ctx.restore();
  }
  return canvas;
}

export async function loadCanvasImages(
  dataUrls: Record<string, string>,
): Promise<CanvasImageMap> {
  const images: CanvasImageMap = {};
  await Promise.all(
    Object.entries(dataUrls).map(
      ([id, url]) =>
        new Promise<void>((resolve) => {
          const image = new Image();
          image.onload = () => {
            images[id] = image;
            resolve();
          };
          image.onerror = () => resolve();
          image.src = url;
        }),
    ),
  );
  return images;
}

export async function waitForFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('400 32px "Inter"'),
      document.fonts.load('800 32px "Inter"'),
      document.fonts.load('400 32px "Fraunces"'),
      document.fonts.load('400 32px "IBM Plex Mono"'),
      document.fonts.load('700 32px "IBM Plex Mono"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Font loading failures fall back to system fonts.
  }
}

export async function renderSlideCanvasBlob(
  deck: Deck,
  slide: Slide,
  slideIndex: number,
  dataUrls: Record<string, string>,
  scale: number,
): Promise<Blob> {
  await waitForFonts();
  const images = await loadCanvasImages(dataUrls);
  const canvas = drawSlideToCanvas(deck, slide, slideIndex, images, scale);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode the slide as PNG."));
    }, "image/png");
  });
}
