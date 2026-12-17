import { nowIso, uid } from "../lib/id";
import { createSlideFromLayout } from "../slides/layouts";
import type { Deck } from "./types";

export function createSampleDeck(): Deck {
  const timestamp = nowIso();
  const layouts = ["cover", "statement", "bullets", "chart", "cta"] as const;
  return {
    id: uid("deck"),
    name: "Sample carousel",
    canvas: { width: 1080, height: 1350 },
    themeId: "field-notes",
    createdAt: timestamp,
    updatedAt: timestamp,
    slides: layouts.map((layout) => createSlideFromLayout(layout, uid)),
  };
}
