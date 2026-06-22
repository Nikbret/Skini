// IndexedDB layer for Skini. Single responsibility: persistence.
const DB_NAME = 'skini-db';
const DB_VERSION = 2;

const STORES = {
  meta: 'meta',       // key/value settings, keyPath 'key'
  entries: 'entries',  // keyPath 'id' (= date string YYYY-MM-DD)
  products: 'products', // keyPath 'id' autoIncrement
  tags: 'tags'         // keyPath 'id' autoIncrement
};

const DEFAULT_TAGS = ['Klar', 'Ausbruch', 'Gereizt', 'Trocken', 'Fettig', 'Juckend'];

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      const txn = e.target.transaction;
      const oldVersion = e.oldVersion;

      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.entries)) {
        const store = db.createObjectStore(STORES.entries, { keyPath: 'id' });
        store.createIndex('byDay', 'day', { unique: false });
        store.createIndex('byDate', 'date', { unique: true });
      }
      if (!db.objectStoreNames.contains(STORES.products)) {
        db.createObjectStore(STORES.products, { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(STORES.tags)) {
        db.createObjectStore(STORES.tags, { keyPath: 'id', autoIncrement: true });
      }

      // v1 -> v2: introduce per-product AM/PM time-of-day, and per-entry
      // productUsage (replaces the flat productIds array). Existing data is
      // migrated in place: products default to 'BOTH', existing entry
      // product selections become { productId, time: 'BOTH' } so nothing
      // disappears or needs re-entering.
      if (oldVersion < 2) {
        const productsStore = txn.objectStore(STORES.products);
        productsStore.openCursor().onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (!cursor) return;
          const product = cursor.value;
          if (!product.timeOfDay) {
            product.timeOfDay = 'BOTH';
            cursor.update(product);
          }
          cursor.continue();
        };

        const entriesStore = txn.objectStore(STORES.entries);
        entriesStore.openCursor().onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (!cursor) return;
          const entry = cursor.value;
          if (!entry.productUsage) {
            entry.productUsage = (entry.productIds || []).map((productId) => ({ productId, time: 'BOTH' }));
            delete entry.productIds;
            cursor.update(entry);
          }
          cursor.continue();
        };
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
  return dbPromise;
}

function tx(storeName, mode = 'readonly') {
  return openDB().then((db) => db.transaction(storeName, mode).objectStore(storeName));
}

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ---------- Meta / Settings ----------
async function getMeta(key) {
  const store = await tx(STORES.meta);
  const result = await promisify(store.get(key));
  return result ? result.value : undefined;
}

async function setMeta(key, value) {
  const store = await tx(STORES.meta, 'readwrite');
  await promisify(store.put({ key, value }));
}

async function getStartDate() {
  return getMeta('startDate');
}

async function setStartDate(dateStr) {
  return setMeta('startDate', dateStr);
}

// ---------- Entries ----------
// Entry shape: { id: 'YYYY-MM-DD', date: 'YYYY-MM-DD', day: number,
//   photos: { front: Blob|null, left: Blob|null, right: Blob|null },
//   notes: string, productUsage: { productId: number, time: 'AM'|'PM'|'BOTH' }[],
//   tagIds: number[], createdAt, updatedAt }

async function saveEntry(entry) {
  const store = await tx(STORES.entries, 'readwrite');
  entry.updatedAt = Date.now();
  if (!entry.createdAt) entry.createdAt = entry.updatedAt;
  await promisify(store.put(entry));
  return entry;
}

async function getEntry(id) {
  const store = await tx(STORES.entries);
  return promisify(store.get(id));
}

async function getAllEntries() {
  const store = await tx(STORES.entries);
  const all = await promisify(store.getAll());
  return all.sort((a, b) => b.date.localeCompare(a.date));
}

async function deleteEntry(id) {
  const store = await tx(STORES.entries, 'readwrite');
  await promisify(store.delete(id));
}

// ---------- Products ----------
async function getAllProducts() {
  const store = await tx(STORES.products);
  return promisify(store.getAll());
}

async function addProduct(product) {
  const store = await tx(STORES.products, 'readwrite');
  return promisify(store.add({ timeOfDay: 'BOTH', ...product }));
}

async function updateProduct(product) {
  const store = await tx(STORES.products, 'readwrite');
  return promisify(store.put(product));
}

async function deleteProduct(id) {
  const store = await tx(STORES.products, 'readwrite');
  return promisify(store.delete(id));
}

// ---------- Tags ----------
async function getAllTags() {
  const store = await tx(STORES.tags);
  const tags = await promisify(store.getAll());
  if (tags.length === 0) {
    for (const name of DEFAULT_TAGS) {
      await addTag({ name });
    }
    return getAllTags();
  }
  return tags;
}

async function addTag(tag) {
  const store = await tx(STORES.tags, 'readwrite');
  return promisify(store.add(tag));
}

async function deleteTag(id) {
  const store = await tx(STORES.tags, 'readwrite');
  return promisify(store.delete(id));
}

// ---------- Storage estimate ----------
async function getStorageEstimate() {
  if (navigator.storage && navigator.storage.estimate) {
    return navigator.storage.estimate();
  }
  return null;
}

// ---------- Wipe (used by import "overwrite" mode) ----------
async function clearAllEntries() {
  const store = await tx(STORES.entries, 'readwrite');
  await promisify(store.clear());
}

export const db = {
  getStartDate,
  setStartDate,
  saveEntry,
  getEntry,
  getAllEntries,
  deleteEntry,
  getAllProducts,
  addProduct,
  updateProduct,
  deleteProduct,
  getAllTags,
  addTag,
  deleteTag,
  getStorageEstimate,
  clearAllEntries,
  getMeta,
  setMeta
};
