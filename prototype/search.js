'use strict';

// Full-text search over IndexedDB segments using MiniSearch (no server).

const MiniSearch = require('minisearch');

function buildIndex(videos, segments) {
  const titleById = new Map(videos.map((v) => [v.videoId, v.title]));
  const docs = segments.map((s) => ({
    id: `${s.videoId}:${s.start}`,
    videoId: s.videoId,
    start: s.start,
    text: s.text,
    title: titleById.get(s.videoId) || s.videoId,
  }));

  const index = new MiniSearch({
    fields: ['text'],
    storeFields: ['videoId', 'start', 'text', 'title'],
    idField: 'id',
  });
  index.addAll(docs);
  return index;
}

function search(index, query, options = {}) {
  return index.search(query, { prefix: true, fuzzy: 0.2, ...options });
}

module.exports = { buildIndex, search };
