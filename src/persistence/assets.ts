import type { AssetRecord } from "../model/types";
import { getAllFromStore, STORES, withStore } from "./db";

export async function listAssets(): Promise<AssetRecord[]> {
  return getAllFromStore<AssetRecord>(STORES.assets);
}

export async function putAsset(asset: AssetRecord): Promise<void> {
  await withStore(STORES.assets, "readwrite", (store) => store.put(asset));
}

export async function getAsset(id: string): Promise<AssetRecord | undefined> {
  return withStore<AssetRecord | undefined>(STORES.assets, "readonly", (store) =>
    store.get(id),
  );
}

export async function deleteAsset(id: string): Promise<void> {
  await withStore(STORES.assets, "readwrite", (store) => store.delete(id));
}
