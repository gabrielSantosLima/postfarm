import { createSampleDeck } from "../model/sampleDeck";
import { listDecks, putDeck } from "./decks";
import { markSampleSeeded, wasSampleSeeded } from "./prefs";

let seedPromise: Promise<void> | null = null;

export function ensureSampleDeck(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      if (wasSampleSeeded()) return;
      const existing = await listDecks();
      if (existing.length > 0) {
        markSampleSeeded();
        return;
      }
      await putDeck(createSampleDeck());
      markSampleSeeded();
    })().catch((error: unknown) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}
