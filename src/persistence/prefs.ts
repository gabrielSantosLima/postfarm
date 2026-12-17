import type { Preferences } from "../model/types";

const PREFERENCES_KEY = "postfarm.preferences.v1";
const SEEDED_KEY = "postfarm.sampleSeeded.v1";

const DEFAULT_PREFERENCES: Preferences = {
  lastView: "library",
  lastDeckId: null,
  lastSlideByDeck: {},
  locale: "en",
};

export function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      lastView: parsed.lastView === "editor" ? "editor" : "library",
      lastDeckId: typeof parsed.lastDeckId === "string" ? parsed.lastDeckId : null,
      lastSlideByDeck:
        parsed.lastSlideByDeck && typeof parsed.lastSlideByDeck === "object"
          ? parsed.lastSlideByDeck
          : {},
      locale: "en",
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(preferences: Preferences): void {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  } catch {
    // Preferences are non-authoritative; ignore storage failures.
  }
}

export function wasSampleSeeded(): boolean {
  try {
    return localStorage.getItem(SEEDED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markSampleSeeded(): void {
  try {
    localStorage.setItem(SEEDED_KEY, "1");
  } catch {
    // Seeding marker is best-effort.
  }
}
