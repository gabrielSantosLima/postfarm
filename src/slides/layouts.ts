import type {
  ChartElement,
  Slide,
  SlideElement,
  TextPreset,
} from "../model/types";

export const LAYOUT_IDS = [
  "cover",
  "statement",
  "bullets",
  "chart",
  "quote",
  "cta",
] as const;
export type LayoutId = (typeof LAYOUT_IDS)[number];

export const LAYOUT_NAMES: Record<LayoutId, string> = {
  cover: "Cover",
  statement: "Statement",
  bullets: "Bullets",
  chart: "Chart",
  quote: "Quote",
  cta: "CTA",
};

function text(
  id: string,
  preset: TextPreset,
  x: number,
  y: number,
  w: number,
  h: number,
  body: string,
  fontSize: number,
  align: "left" | "center" | "right" = "left",
): SlideElement {
  return { id, type: "text", preset, x, y, w, h, text: body, fontSize, align };
}

function chart(id: string, x: number, y: number, w: number, h: number): ChartElement {
  return {
    id,
    type: "chart",
    chart: "bar",
    x,
    y,
    w,
    h,
    title: "Saves by week",
    labels: ["W1", "W2", "W3", "W4"],
    values: [24, 38, 32, 52],
  };
}

type IdFactory = (prefix: string) => string;

export function createLayoutElements(layout: LayoutId, uid: IdFactory): SlideElement[] {
  switch (layout) {
    case "cover":
      return [
        text(uid("el"), "kicker", 8, 8, 60, 5, "LINKEDIN CAROUSEL", 0.017),
        text(uid("el"), "title", 8, 20, 82, 30, "Turn one idea into a carousel people finish.", 0.075),
        text(uid("el"), "subtitle", 8, 54, 62, 10, "A quiet editor for creators who care about clarity, pace and a clean final export.", 0.024),
        text(uid("el"), "pill", 8, 84, 24, 5, "postfarm.app", 0.017, "center"),
        text(uid("el"), "page", 78, 90, 14, 4, "01", 0.016, "right"),
      ];
    case "statement":
      return [
        text(uid("el"), "kicker", 8, 8, 60, 5, "THE PROBLEM", 0.017),
        text(uid("el"), "title", 8, 24, 82, 38, "Most carousels explain too much.", 0.08),
        text(uid("el"), "subtitle", 8, 66, 60, 10, "One idea per slide is a design constraint, not a limitation.", 0.024),
      ];
    case "bullets":
      return [
        text(uid("el"), "kicker", 8, 8, 60, 5, "THE SYSTEM", 0.017),
        text(uid("el"), "title", 8, 16, 80, 15, "Three moves.", 0.055),
        text(uid("el"), "body", 8, 36, 72, 40, "01  Frame the tension\n02  Prove the shift\n03  Invite the next step", 0.03),
      ];
    case "chart":
      return [
        text(uid("el"), "kicker", 8, 8, 60, 5, "THE DATA", 0.017),
        text(uid("el"), "title", 8, 14, 80, 12, "Saves went up 38%.", 0.05),
        chart(uid("el"), 8, 28, 84, 48),
        text(uid("el"), "subtitle", 8, 82, 70, 8, "One number, one takeaway.", 0.018),
      ];
    case "quote":
      return [
        text(uid("el"), "kicker", 8, 8, 60, 5, "A QUIET IDEA", 0.017),
        text(uid("el"), "quote", 8, 22, 84, 42, "“Clarity is a feature, not a style.”", 0.065),
        text(uid("el"), "caption", 8, 72, 60, 8, "— Postfarm notes", 0.02),
      ];
    case "cta":
      return [
        text(uid("el"), "kicker", 8, 8, 60, 5, "NEXT STEP", 0.017),
        text(uid("el"), "title", 8, 20, 82, 28, "Build yours in ten minutes.", 0.075),
        text(uid("el"), "subtitle", 8, 52, 64, 10, "Start with one idea. Let the theme do the rest.", 0.024),
        text(uid("el"), "pill", 8, 76, 30, 5, "postfarm.app", 0.017, "center"),
      ];
  }
}

export function createSlideFromLayout(layout: LayoutId, uid: IdFactory): Slide {
  return { id: uid("slide"), elements: createLayoutElements(layout, uid) };
}
