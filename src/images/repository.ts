import type { AssetRecord, Deck } from "../model/types";
import { deleteAsset, getAsset, listAssets, putAsset } from "../persistence/assets";

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

let assetCounter = 0;

export function createAssetId(): string {
  assetCounter += 1;
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 8)
      : Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  return `asset_${Date.now().toString(36)}_${random}${assetCounter}`;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return "Use a PNG, JPEG or WebP image.";
  }
  if (file.size === 0) return "That image file is empty.";
  if (file.size > MAX_IMAGE_BYTES) {
    return "That image is larger than 20 MB. Choose a smaller file.";
  }
  return null;
}

export async function createImageAsset(file: File): Promise<AssetRecord> {
  const error = validateImageFile(file);
  if (error) throw new Error(error);
  const record: AssetRecord = {
    id: createAssetId(),
    name: file.name || "image",
    mime: file.type,
    size: file.size,
    blob: file,
  };
  await putAsset(record);
  return record;
}

export function collectAssetIds(deck: Deck): string[] {
  const ids = new Set<string>();
  for (const slide of deck.slides) {
    for (const element of slide.elements) {
      if (element.type === "image" && element.assetId) ids.add(element.assetId);
    }
  }
  return [...ids];
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read image data."));
    reader.readAsDataURL(blob);
  });
}

export async function loadDeckAssetDataUrls(deck: Deck): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const ids = collectAssetIds(deck);
  await Promise.all(
    ids.map(async (id) => {
      const asset = await getAsset(id);
      if (!asset) return;
      result[id] = await blobToDataUrl(asset.blob);
    }),
  );
  return result;
}

export type DeckAssetUrls = {
  blobUrls: Record<string, string>;
  dataUrls: Record<string, string>;
  missing: string[];
};

export async function loadDeckAssetUrls(deck: Deck): Promise<DeckAssetUrls> {
  const blobUrls: Record<string, string> = {};
  const dataUrls: Record<string, string> = {};
  const missing: string[] = [];
  const ids = collectAssetIds(deck);
  await Promise.all(
    ids.map(async (id) => {
      const asset = await getAsset(id);
      if (!asset) {
        missing.push(id);
        return;
      }
      blobUrls[id] = URL.createObjectURL(asset.blob);
      dataUrls[id] = await blobToDataUrl(asset.blob);
    }),
  );
  return { blobUrls, dataUrls, missing };
}

export function revokeBlobUrls(urls: Record<string, string>): void {
  for (const url of Object.values(urls)) {
    URL.revokeObjectURL(url);
  }
}

export async function pruneUnusedAssets(remainingDecks: Deck[]): Promise<number> {
  const used = new Set<string>();
  for (const deck of remainingDecks) {
    for (const id of collectAssetIds(deck)) used.add(id);
  }
  const assets = await listAssets();
  let removed = 0;
  for (const asset of assets) {
    if (used.has(asset.id)) continue;
    await deleteAsset(asset.id);
    removed += 1;
  }
  return removed;
}
