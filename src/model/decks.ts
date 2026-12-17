import { nowIso, uid } from "../lib/id";
import { createSlideFromLayout } from "../slides/layouts";
import type { Deck, ThemeId } from "./types";

export type CanvasChoice = "4:5" | "1:1";

export const CANVAS_SIZES: Record<CanvasChoice, Deck["canvas"]> = {
  "4:5": { width: 1080, height: 1350 },
  "1:1": { width: 1080, height: 1080 },
};

export function createDeck(
  name: string,
  canvas: CanvasChoice,
  themeId: ThemeId = "field-notes",
): Deck {
  const timestamp = nowIso();
  return {
    id: uid("deck"),
    name: name.trim() || "Untitled carousel",
    canvas: { ...CANVAS_SIZES[canvas] },
    themeId,
    createdAt: timestamp,
    updatedAt: timestamp,
    slides: [createSlideFromLayout("cover", uid)],
  };
}

export function cloneDeck(deck: Deck, name?: string): Deck {
  const timestamp = nowIso();
  const copy: Deck = {
    ...structuredClone(deck),
    id: uid("deck"),
    name: name ?? `${deck.name} copy`,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  copy.slides = copy.slides.map((slide) => ({ ...slide, id: uid("slide") }));
  return copy;
}

export function renameDeck(deck: Deck, name: string): Deck {
  const trimmed = name.trim();
  if (!trimmed || trimmed === deck.name) return deck;
  return { ...deck, name: trimmed, updatedAt: nowIso() };
}

export function touchDeck(deck: Deck): Deck {
  return { ...deck, updatedAt: nowIso() };
}
