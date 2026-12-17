import type { Deck } from "../model/types";
import { getAllFromStore, STORES, withStore } from "./db";

export async function listDecks(): Promise<Deck[]> {
  const decks = await getAllFromStore<Deck>(STORES.decks);
  return decks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getDeck(id: string): Promise<Deck | undefined> {
  return withStore<Deck | undefined>(STORES.decks, "readonly", (store) =>
    store.get(id),
  );
}

export async function putDeck(deck: Deck): Promise<void> {
  await withStore(STORES.decks, "readwrite", (store) => store.put(deck));
}

export async function deleteDeck(id: string): Promise<void> {
  await withStore(STORES.decks, "readwrite", (store) => store.delete(id));
}
