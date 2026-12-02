'use strict';

// Verify the caption-extraction + JSON3 parsing logic from content.js
// against realistic fixtures (no browser).

// --- mock document with a ytInitialPlayerResponse-like script ---
const fakeScript = `
  "videoDetails":{"videoId":"abc123"},
  "captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[
    {"baseUrl":"https://www.youtube.com/api/timedtext?v=abc123\\u0026expire=999\\u0026lang=en\\u0026kind=asr","vssId":"a.en","name":{"simpleText":"English (auto-generated)"}},
    {"baseUrl":"https://www.youtube.com/api/timedtext?v=abc123\\u0026expire=999\\u0026lang=fr","vssId":".fr","name":{"simpleText":"French"}}
  ]}}
`;
global.document = {
  querySelectorAll(sel) {
    return sel === 'script' ? [{ textContent: fakeScript }] : [];
  },
};

// --- copy getCaptionTrackUrl verbatim ---
function getCaptionTrackUrl() {
  const scripts = document.querySelectorAll('script');
  for (const s of scripts) {
    const txt = s.textContent || '';
    const ctIdx = txt.indexOf('"captionTracks"');
    if (ctIdx === -1) continue;
    const baseIdx = txt.indexOf('"baseUrl"', ctIdx);
    if (baseIdx === -1) continue;
    const valStart = txt.indexOf('"', baseIdx + 9) + 1;
    if (valStart <= 0) continue;
    const valEnd = txt.indexOf('"', valStart);
    if (valEnd === -1) continue;
    let url = txt.slice(valStart, valEnd).replace(/\\u0026/g, '&').replace(/\\\//g, '/');
    if (url && !/^https?:/.test(url)) url = 'https://www.youtube.com' + url;
    return url;
  }
  return null;
}

const url = getCaptionTrackUrl();
console.log('extracted baseUrl:', url);
console.log('unescaped & OK:', !!url && url.includes('&lang=en') && !url.includes('\\u0026'));

// --- copy the JSON3 parsing verbatim ---
const fakeData = {
  events: [
    { tStartMs: 0, segs: [{ utf8: 'the anode ' }, { utf8: 'rod protects the tank' }] },
    { tStartMs: 1500, segs: [{ utf8: 'second line' }] },
    { tStartMs: 3000, segs: [] },
  ],
};
const segments = [];
for (const ev of (fakeData.events || [])) {
  if (ev.segs && ev.segs.length) {
    const text = ev.segs.map((sg) => sg.utf8 || '').join(' ').replace(/\s+/g, ' ').trim();
    if (text) segments.push({ start: ev.tStartMs / 1000, text });
  }
}
console.log('parsed segments:', JSON.stringify(segments));
