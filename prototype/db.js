'use strict';

// IndexedDB persistence for reeLm — runs in the browser, and under the
// fake-indexeddb shim for Node tests. No local server required.

const DB_NAME = 'reelm';
const DB_VERSION = 1;

let _dbPromise = null;

function openDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('videos')) {
        db.createObjectStore('videos', { keyPath: 'videoId' });
      }
      if (!db.objectStoreNames.contains('segments')) {
        const seg = db.createObjectStore('segments', { keyPath: 'id', autoIncrement: true });
        seg.createIndex('byVideo', 'videoId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}

function completeAsPromise(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function reqAsPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putVideo(video) {
  const db = await openDB();
  const tx = db.transaction('videos', 'readwrite');
  tx.objectStore('videos').put(video);
  return completeAsPromise(tx);
}

async function putSegments(videoId, segments) {
  const db = await openDB();
  const tx = db.transaction('segments', 'readwrite');
  const store = tx.objectStore('segments');
  for (const s of segments) store.put({ videoId, start: s.start, text: s.text });
  return completeAsPromise(tx);
}

async function getAllVideos() {
  const db = await openDB();
  return reqAsPromise(db.transaction('videos').objectStore('videos').getAll());
}

async function getAllSegments() {
  const db = await openDB();
  return reqAsPromise(db.transaction('segments').objectStore('segments').getAll());
}

async function clearAll() {
  const db = await openDB();
  const t1 = db.transaction('videos', 'readwrite');
  t1.objectStore('videos').clear();
  const t2 = db.transaction('segments', 'readwrite');
  t2.objectStore('segments').clear();
  await Promise.all([completeAsPromise(t1), completeAsPromise(t2)]);
}

module.exports = { openDB, putVideo, putSegments, getAllVideos, getAllSegments, clearAll };
