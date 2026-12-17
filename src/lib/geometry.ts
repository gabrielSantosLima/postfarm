export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export const MIN_ELEMENT_SIZE = 5;

export function elementLabel(element: {
  type: string;
  preset?: string;
  text?: string;
  title?: string;
  chart?: string;
  name?: string;
}): string {
  if (element.type === "text") {
    const text = (element.text ?? "").replace(/\s+/g, " ").trim();
    return text || element.preset || "Text";
  }
  if (element.type === "chart") return element.title || "Chart";
  if (element.type === "image") return "Image";
  return "Shape";
}
