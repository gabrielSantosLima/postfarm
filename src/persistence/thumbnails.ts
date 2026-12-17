import type { Deck, ThumbnailRecord } from "../model/types";
import { getAllFromStore, STORES, withStore } from "./db";

export function thumbnailKey(deckId: string, slideId: string): string {
  return `${deckId}:${slideId}`;
}

export async function getDeckThumbnails(deckId: string): Promise<ThumbnailRecord[]> {
  const all = await getAllFromStore<ThumbnailRecord>(STORES.thumbnails);
  return all.filter((item) => item.deckId === deckId);
}

export async function putThumbnail(record: ThumbnailRecord): Promise<void> {
  await withStore(STORES.thumbnails, "readwrite", (store) => store.put(record));
}

export async function deleteDeckThumbnails(deckId: string): Promise<void> {
  const existing = await getDeckThumbnails(deckId);
  for (const record of existing) {
    await withStore(STORES.thumbnails, "readwrite", (store) =>
      store.delete(record.key),
    );
  }
}

export async function deleteThumbnail(key: string): Promise<void> {
  await withStore(STORES.thumbnails, "readwrite", (store) => store.delete(key));
}

export async function refreshDeckThumbnails(
  deck: Deck,
  renderThumbnail: (deck: Deck, slideIndex: number) => string,
): Promise<string[]> {
  const existing = await getDeckThumbnails(deck.id);
  const validSlideIds = new Set(deck.slides.map((slide) => slide.id));
  for (const record of existing) {
    if (!validSlideIds.has(record.slideId)) {
      await deleteThumbnail(record.key);
    }
  }
  const urls: string[] = [];
  const now = new Date().toISOString();
  for (let index = 0; index < deck.slides.length; index += 1) {
    const slide = deck.slides[index];
    if (!slide) continue;
    const key = thumbnailKey(deck.id, slide.id);
    const cached = existing.find((item) => item.key === key);
    const dataUrl = renderThumbnail(deck, index);
    if (!cached || cached.dataUrl !== dataUrl) {
      await putThumbnail({
        key,
        deckId: deck.id,
        slideId: slide.id,
        dataUrl,
        updatedAt: now,
      });
    }
    urls.push(dataUrl);
  }
  return urls;
}
