// Keeps the user's save in this browser only (IndexedDB) and tracks the
// global "Save progress" toggle (localStorage). Nothing leaves the device.
import { parseSave } from './save.js';

const DB = 'sky2-info', STORE = 'kv', KEY = 'save', TOGGLE = 'sky2.showProgress';
let current = null;   // { name, bytes, parsed }

function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction(STORE, mode), req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => res(req?.result);
    tx.onerror = () => rej(tx.error);
  });
}

const emit = () => window.dispatchEvent(new CustomEvent('save-changed'));

export async function loadStored() {
  try {
    const rec = await idb('readonly', s => s.get(KEY));
    if (rec) current = { ...rec, parsed: parseSave(rec.bytes) };
  } catch (e) {
    console.warn('Stored save could not be read:', e);
    current = null;
  }
  emit();
}

export async function setFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parsed = parseSave(bytes);           // throws SaveError on bad files
  const rec = { name: file.name, size: bytes.length, loadedAt: new Date().toISOString(), bytes };
  await idb('readwrite', s => s.put(rec, KEY));
  current = { ...rec, parsed };
  localStorage.setItem(TOGGLE, '1');
  emit();
}

export async function clear() {
  await idb('readwrite', s => s.delete(KEY));
  current = null;
  emit();
}

export const getSave = () => current;
export const progressOn = () => !!current && localStorage.getItem(TOGGLE) !== '0';
export function setProgress(on) { localStorage.setItem(TOGGLE, on ? '1' : '0'); emit(); }
