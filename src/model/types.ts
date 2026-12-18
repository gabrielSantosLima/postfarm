export type ThemeId =
  | "field-notes"
  | "ripe"
  | "mint"
  | "night"
  | "editorial"
  | "signal";

export type CanvasSize = { width: 1080; height: 1080 | 1350 };

export type Deck = {
  id: string;
  name: string;
  canvas: CanvasSize;
  themeId: ThemeId;
  createdAt: string;
  updatedAt: string;
  slides: Slide[];
};

export type Slide = {
  id: string;
  elements: SlideElement[];
};

export type BaseElement = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  opacity?: number;
  locked?: boolean;
  visible?: boolean;
};

export type TextPreset =
  | "kicker"
  | "title"
  | "subtitle"
  | "body"
  | "quote"
  | "caption"
  | "stat"
  | "page"
  | "pill";

export type TextElement = BaseElement & {
  type: "text";
  preset: TextPreset;
  text: string;
  fontSize: number;
  align: "left" | "center" | "right";
  color?: string;
};

export type ImageElement = BaseElement & {
  type: "image";
  assetId: string;
  source: "upload" | "unsplash";
  fit: "cover" | "contain";
  focalPoint?: { x: number; y: number };
  radius?: number;
  alt: string;
  attribution?: { name: string; url: string };
};

export type ChartElement = BaseElement & {
  type: "chart";
  chart: "bar" | "line" | "donut" | "stat";
  title: string;
  labels: string[];
  values: number[];
  colorMode?: "theme" | "custom";
  colors?: string[];
};

export type ShapeElement = BaseElement & {
  type: "shape";
  shape: "rect" | "circle";
  fill: string;
  radius?: number;
};

export type SlideElement =
  | TextElement
  | ImageElement
  | ChartElement
  | ShapeElement;

export type AssetRecord = {
  id: string;
  name: string;
  mime: string;
  size: number;
  blob: Blob;
};

export type ThumbnailRecord = {
  key: string;
  deckId: string;
  slideId: string;
  dataUrl: string;
  updatedAt: string;
};

export type Preferences = {
  lastView: "library" | "editor";
  lastDeckId: string | null;
  lastSlideByDeck: Record<string, string>;
  railWidth: number;
  inspectorWidth: number;
  locale: "en";
};
