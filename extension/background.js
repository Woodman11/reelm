'use strict';

// reeLm background service worker — serverless (IndexedDB + MiniSearch).
// No local server, no Homebrew, no Go binary. Runs on any Chrome on any OS.

importScripts('minisearch.js');

const DB_NAME = 'reelm';
const DB_VERSION = 1;

let _dbPromise = null;
let _index = null;
let _indexDirty = true;

// ---- IndexedDB -------------------------------------------------------------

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

async function getVideo(videoId) {
  const db = await openDB();
  return reqAsPromise(db.transaction('videos').objectStore('videos').get(videoId));
}

async function putVideo(video) {
  const db = await openDB();
  const tx = db.transaction('videos', 'readwrite');
  tx.objectStore('videos').put(video);
  return completeAsPromise(tx);
}

// Replaces any existing segments for this video (idempotent on re-save).
async function putSegments(videoId, segments) {
  const db = await openDB();
  const tx = db.transaction('segments', 'readwrite');
  const store = tx.objectStore('segments');
  const idx = store.index('byVideo');
  const keysReq = idx.getAllKeys(IDBKeyRange.only(videoId));
  keysReq.onsuccess = () => {
    for (const k of keysReq.result) store.delete(k);
    for (const s of segments) {
      store.put({ videoId, start: Math.floor(s.start), text: s.text });
    }
  };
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

// ---- Search index ----------------------------------------------------------

async function ensureIndex() {
  if (_index && !_indexDirty) return _index;
  const [videos, segments] = await Promise.all([getAllVideos(), getAllSegments()]);
  const byId = new Map(videos.map((v) => [v.videoId, v]));

  const docs = segments.map((s) => {
    const v = byId.get(s.videoId) || {};
    return {
      // Each stored segment has a unique autoIncrement `id`; deriving the key from
      // `${videoId}:${start}` collides when two transcript lines share the same second.
      id: String(s.id),
      videoId: s.videoId,
      start: s.start,
      text: s.text,
      title: v.title || s.videoId,
      savedAt: v.savedAt || 0,
    };
  });

  _index = new MiniSearch({
    fields: ['text'],
    storeFields: ['videoId', 'start', 'text', 'title', 'savedAt'],
    idField: 'id',
  });
  _index.addAll(docs);
  _indexDirty = false;
  return _index;
}

// Group hits by video (5 max per video), order by first/best hit, cap 100.
function searchResults(index, query) {
  const hits = index.search(query, { prefix: true, fuzzy: 0.2 });
  const groups = new Map();
  for (const h of hits) {
    if (!groups.has(h.videoId)) groups.set(h.videoId, []);
    if (groups.get(h.videoId).length < 5) groups.get(h.videoId).push(h);
  }
  const flat = [];
  for (const arr of groups.values()) flat.push(...arr);
  return flat.slice(0, 100).map((h) => ({
    title: h.title,
    videoId: h.videoId,
    startSecs: h.start,
    savedAt: h.savedAt,
    url: `https://youtube.com/watch?v=${h.videoId}&t=${h.start}`,
  }));
}

// ---- Message handlers ------------------------------------------------------

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'save') {
    const { videoId, currentTime, title } = msg.data || {};
    if (!videoId) {
      sendResponse({ ok: false, data: { message: 'Missing videoId' } });
      return;
    }
    (async () => {
      const existing = await getVideo(videoId);
      const cleanTitle =
        (title || '').replace(/^\(\d+\)\s*/, '').trim() || 'Unknown';
      if (existing) {
        sendResponse({
          ok: true,
          data: { message: `Already saved — ${cleanTitle}`, new_save: false },
        });
        return;
      }
      const savedAt = Math.floor(Date.now() / 1000);
      const cur = Math.floor(currentTime || 0);
      await putVideo({ videoId, title: cleanTitle, savedAt, currentTime: cur });
      const m = Math.floor(cur / 60);
      const s = Math.floor(cur % 60);
      sendResponse({
        ok: true,
        data: {
          message: `Saved @ ${m}:${String(s).padStart(2, '0')} — ${cleanTitle}`,
          new_save: true,
        },
      });
    })().catch((e) => sendResponse({ ok: false, data: { message: String(e) } }));
    return true;
  }

  if (msg.type === 'transcript') {
    const { videoId, segments } = msg.data || {};
    console.log('[reeLm] transcript msg received:', videoId, segments ? segments.length : 0);
    if (!videoId || !segments || !segments.length) { sendResponse({ ok: false }); return; }
    const clean = segments
      .filter((s) => s && s.text && String(s.text).trim())
      .map((s) => ({ start: s.start, text: String(s.text).trim() }));
    if (!clean.length) { sendResponse({ ok: false }); return; }
    (async () => {
      try {
        await putSegments(videoId, clean);
        console.log('[reeLm] stored', clean.length, 'segments for', videoId);
        _indexDirty = true;
        _index = null;
        sendResponse({ ok: true });
      } catch (e) {
        sendResponse({ ok: false, error: String(e) });
      }
    })();
    return true; // keep the worker alive until the async store completes
  }

  if (msg.type === 'search') {
    const q = (msg.query || '').trim();
    if (!q) {
      sendResponse({ ok: true, results: [] });
      return;
    }
    (async () => {
      try {
        const index = await ensureIndex();
        sendResponse({ ok: true, results: searchResults(index, q) });
      } catch (e) {
        sendResponse({ ok: false, error: String(e), results: [] });
      }
    })();
    return true;
  }

  if (msg.type === 'stats') {
    (async () => {
      try {
        const [videos, segments] = await Promise.all([getAllVideos(), getAllSegments()]);
        const indexed = new Set(segments.map((s) => s.videoId)).size;
        sendResponse({ ok: true, total: videos.length, indexed });
      } catch (e) {
        sendResponse({ ok: false, error: String(e) });
      }
    })();
    return true;
  }

  if (msg.type === 'wipe') {
    (async () => {
      try {
        const videos = await getAllVideos();
        await clearAll();
        _index = null;
        _indexDirty = true;
        sendResponse({ ok: true, deleted: videos.length });
      } catch (e) {
        sendResponse({ ok: false, error: String(e) });
      }
    })();
    return true;
  }
});
