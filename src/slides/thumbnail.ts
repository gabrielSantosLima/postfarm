import type { Deck, Slide, SlideElement } from "../model/types";
import { THEMES } from "../themes/themes";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colorFor(value: string | undefined, deck: Deck, fallback: string): string {
  const theme = THEMES[deck.themeId];
  if (!value) return fallback;
  if (value === "text" || value === "ink") return theme.text;
  if (value === "accent") return theme.accent;
  if (value === "accent2") return theme.accent2;
  if (value === "muted") return theme.muted;
  if (value === "mist") return theme.border;
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value;
  return fallback;
}

function wrapText(text: string, maxChars: number): string[] {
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
      if (candidate.length > maxChars && current) {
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

function renderElement(
  element: SlideElement,
  deck: Deck,
  slideIndex: number,
  slideCount: number,
  assetDataUrls: Record<string, string>,
): string {
  if (element.visible === false) return "";
  const theme = THEMES[deck.themeId];
  const W = deck.canvas.width;
  const H = deck.canvas.height;
  const x = (element.x / 100) * W;
  const y = (element.y / 100) * H;
  const w = (element.w / 100) * W;
  const h = (element.h / 100) * H;
  const opacity = element.opacity ?? 1;

  if (element.type === "shape") {
    const fill = colorFor(element.fill, deck, theme.accent);
    if (element.shape === "circle") {
      return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" opacity="${opacity}"/>`;
    }
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${element.radius ?? 0}" fill="${fill}" opacity="${opacity}"/>`;
  }

  if (element.type === "image") {
    const dataUrl = assetDataUrls[element.assetId];
    const radius = element.radius ?? 0;
    if (dataUrl) {
      const clipId = `clip-${element.id}`;
      const preserve = element.fit === "contain" ? "xMidYMid meet" : "xMidYMid slice";
      return `<g opacity="${opacity}"><defs><clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}"/></clipPath></defs><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${theme.border}"/><image href="${escapeXml(dataUrl)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${preserve}" clip-path="url(#${clipId})"/></g>`;
    }
    const labelSize = Math.max(16, Math.min(w, h) * 0.075);
    return `<g opacity="${opacity}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${theme.border}"/><rect x="${x + w * 0.04}" y="${y + h * 0.06}" width="${w * 0.92}" height="${h * 0.88}" rx="${Math.max(4, radius * 0.6)}" fill="${theme.bg}" opacity="0.35"/><path d="M${x + w * 0.14} ${y + h * 0.68} L${x + w * 0.38} ${y + h * 0.44} L${x + w * 0.56} ${y + h * 0.6} L${x + w * 0.72} ${y + h * 0.38} L${x + w * 0.88} ${y + h * 0.68} Z" fill="${theme.muted}" opacity="0.32"/><text x="${x + w / 2}" y="${y + h * 0.84}" text-anchor="middle" font-family="Inter, sans-serif" font-size="${labelSize}" font-weight="700" fill="${theme.muted}">Image missing</text></g>`;
  }

  if (element.type === "chart") {
    const chartTitle = escapeXml(element.title);
    let body = "";
    if (element.chart === "stat") {
      const value = element.values[0] ?? 0;
      body = `<text x="${x + w / 2}" y="${y + h * 0.58}" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="${Math.min(h * 0.42, 96)}" fill="${theme.accent}">${escapeXml(String(value))}</text>`;
    } else if (element.chart === "donut") {
      const total = element.values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
      const radius = Math.min(w, h) * 0.34;
      const cx = x + w / 2;
      const cy = y + h * 0.58;
      const circumference = 2 * Math.PI * radius;
      let offset = 0;
      body = element.values
        .map((value, index) => {
          const fraction = Math.max(0, value) / total;
          const dash = fraction * circumference;
          const color = theme.chart[index % theme.chart.length] ?? theme.accent;
          const circle = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${color}" stroke-width="${radius * 0.42}" stroke-dasharray="${dash} ${circumference - dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"/>`;
          offset += dash;
          return circle;
        })
        .join("");
    } else if (element.chart === "line") {
      const max = Math.max(...element.values, 1);
      const min = Math.min(...element.values, 0);
      const range = max - min || 1;
      const points = element.values
        .map((value, index) => {
          const px = element.values.length === 1 ? x + w / 2 : x + (index / (element.values.length - 1)) * w;
          const py = y + h * 0.85 - ((value - min) / range) * h * 0.62;
          return `${px},${py}`;
        })
        .join(" ");
      body = `<polyline points="${points}" fill="none" stroke="${theme.accent}" stroke-width="${Math.max(4, w * 0.012)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else {
      const max = Math.max(...element.values, 1);
      const count = Math.max(element.values.length, 1);
      const gap = (w / count) * 0.28;
      const barWidth = (w - gap * (count + 1)) / count;
      body = element.values
        .map((value, index) => {
          const barHeight = (Math.max(0, value) / max) * h * 0.65;
          const bx = x + gap + index * (barWidth + gap);
          const by = y + h * 0.88 - barHeight;
          const color = theme.chart[index % theme.chart.length] ?? theme.accent;
          return `<rect x="${bx}" y="${by}" width="${barWidth}" height="${barHeight}" rx="${Math.min(8, barWidth * 0.12)}" fill="${color}"/>`;
        })
        .join("");
    }
    return `<g opacity="${opacity}">${chartTitle ? `<text x="${x}" y="${y + 28}" font-family="Inter, sans-serif" font-weight="700" font-size="30" fill="${theme.muted}">${chartTitle}</text>` : ""}${body}</g>`;
  }

  // Text
  const fontSize = element.fontSize * W;
  const resolvedColor = colorFor(element.color, deck, presetColor(element.preset, theme));
  const alias = element.align === "center" ? "middle" : element.align === "right" ? "end" : "start";
  const anchorX = element.align === "center" ? x + w / 2 : element.align === "right" ? x + w : x;
  const text = element.preset === "page" ? `${slideIndex + 1} / ${slideCount}` : element.text;
  const charsPerLine = Math.max(8, Math.floor(w / (fontSize * 0.52)));
  const lines = wrapText(text, charsPerLine);
  const lineHeight = fontSize * 1.12;
  const weight = element.preset === "kicker" || element.preset === "page" ? 700 : element.preset === "body" || element.preset === "caption" || element.preset === "subtitle" ? 500 : 800;
  const family = theme.display === "serif" && (element.preset === "title" || element.preset === "quote" || element.preset === "stat") ? "Georgia, serif" : "Inter, sans-serif";
  const letterSpacing = element.preset === "kicker" ? fontSize * 0.08 : 0;
  const tspans = lines
    .map((line, index) => `<tspan x="${anchorX}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`)
    .join("");
  const pill = element.preset === "pill"
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${theme.accent}"/>`
    : "";
  const pillTextColor = element.preset === "pill" ? theme.bg : resolvedColor;
  return `<g opacity="${opacity}">${pill}<text x="${anchorX}" y="${y + (element.preset === "pill" ? h * 0.66 : fontSize)}" text-anchor="${alias}" font-family="${family}" font-weight="${weight}" font-size="${fontSize}" letter-spacing="${letterSpacing}" fill="${pillTextColor}">${tspans}</text></g>`;
}

function presetColor(preset: string, theme: (typeof THEMES)[Deck["themeId"]]): string {
  if (preset === "kicker" || preset === "stat") return theme.accent;
  if (preset === "quote") return theme.text;
  if (preset === "subtitle" || preset === "caption" || preset === "body" || preset === "page") return theme.muted;
  return theme.text;
}

export function renderSlideThumbnailDataUrl(
  deck: Deck,
  slideIndex: number,
  assetDataUrls: Record<string, string> = {},
): string {
  const slide: Slide | undefined = deck.slides[slideIndex];
  const theme = THEMES[deck.themeId];
  const W = deck.canvas.width;
  const H = deck.canvas.height;
  if (!slide) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${theme.bg}"/></svg>`)}`;
  }
  const elements = slide.elements
    .map((element) =>
      renderElement(element, deck, slideIndex, deck.slides.length, assetDataUrls),
    )
    .join("");
  const grid = theme.id === "mint"
    ? `<defs><pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M64 0H0V64" fill="none" stroke="${theme.border}" stroke-width="2"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#grid)"/>`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${theme.bg}"/>${grid}${elements}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
