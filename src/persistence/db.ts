const DB_NAME = "postfarm";
const DB_VERSION = 1;

export const STORES = {
  decks: "decks",
  assets: "assets",
  settings: "settings",
  thumbnails: "thumbnails",
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB is not available in this browser."));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORES.decks)) {
          db.createObjectStore(STORES.decks, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORES.assets)) {
          db.createObjectStore(STORES.assets, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORES.settings)) {
          db.createObjectStore(STORES.settings, { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(STORES.thumbnails)) {
          db.createObjectStore(STORES.thumbnails, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Could not open the local database."));
      request.onblocked = () =>
        reject(new Error("The local database is blocked by another tab."));
    });
  }
  return dbPromise;
}

export async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = action(transaction.objectStore(storeName));
    let result: T;
    request.onsuccess = () => {
      result = request.result;
    };
    request.onerror = () =>
      reject(request.error ?? new Error(`Request failed in ${storeName}.`));
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () =>
      reject(transaction.error ?? new Error(`Transaction failed in ${storeName}.`));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error(`Transaction aborted in ${storeName}.`));
  });
}

export async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  return withStore<T[]>(storeName, "readonly", (store) => store.getAll());
}

export async function writeDeckWithAssets(
  deck: unknown,
  assets: unknown[],
): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([STORES.assets, STORES.decks], "readwrite");
    try {
      const assetStore = transaction.objectStore(STORES.assets);
      for (const asset of assets) assetStore.put(asset);
      transaction.objectStore(STORES.decks).put(deck);
    } catch (error) {
      transaction.abort();
      reject(error instanceof Error ? error : new Error("Could not write the imported deck."));
      return;
    }
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Could not write the imported deck."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Could not write the imported deck."));
  });
}
