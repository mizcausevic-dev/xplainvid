// Keeps the user's pictures in this browser (IndexedDB), next to the autosaved project. Nothing leaves the device.
import { addDataUrl, getImage } from '../engine/images.js';

const open = () => new Promise((ok, fail) => {
  const r = indexedDB.open('xv.images', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('images');
  r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); r.onblocked = () => fail(new Error('blocked'));
});
async function run(mode, fn) {
  const db = await open();
  try {
    return await new Promise((ok, fail) => { const tx = db.transaction('images', mode), req = fn(tx.objectStore('images')); tx.oncomplete = () => ok(req?.result); tx.onerror = tx.onabort = () => fail(tx.error); });
  } finally { db.close(); }
}
/** Save one picture. Resolves to false when the browser refuses (private window, storage full). */
export async function saveImage(id) {
  const img = getImage(id); if (!img) return false;
  try { await run('readwrite', (s) => s.put(img.url, id)); return true; } catch { return false; }
}
/** Bring back the pictures still in use and forget the rest. Resolves to the ids that could not be found. */
export async function restoreImages(ids) {
  const want = new Set(ids), missing = [];
  try {
    const keys = await run('readonly', (s) => s.getAllKeys());
    for (const k of keys) if (!want.has(k)) await run('readwrite', (s) => s.delete(k));
  } catch { return [...want]; }
  for (const id of want) {
    try { const url = await run('readonly', (s) => s.get(id)); if (!url) { missing.push(id); continue; } await addDataUrl(url, { keep: id }); } catch { missing.push(id); }
  }
  return missing;
}
