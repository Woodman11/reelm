document.addEventListener('keydown', (e) => {
  // Shift+Y — use capture phase (third arg true) so YouTube's stopPropagation() can't swallow it
  if (e.code !== 'KeyY' || !e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.repeat) return; // holding Shift+Y auto-repeats keydown → double-save race → panel stays open
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  e.preventDefault();

  const video = document.querySelector('video');
  if (!video) {
    showToast('No video found on page', 'error');
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const videoId = params.get('v');
  if (!videoId) return; // not on a watch page, ignore silently

  const currentTime = Math.floor(video.currentTime);
  const title = document.title.replace(/ - YouTube$/, '').replace(/^\(\d+\)\s*/, '').trim();

  // Route through background service worker to avoid Private Network Access block
  chrome.runtime.sendMessage(
    {type: 'save', data: {videoId, currentTime, title}},
    response => {
      if (chrome.runtime.lastError) {
        showToast('Extension error — reload page', 'error');
        return;
      }
      if (response && response.ok) {
        showToast(response.data.message);
        if (response.data.new_save) uploadTranscript(videoId);
      } else {
        showToast('Save failed — try reloading the page', 'error');
      }
    }
  );
}, true);

// Read transcript segments from YouTube's transcript panel DOM.
// YouTube replaced ytd-transcript-segment-renderer with transcript-segment-view-model
// (2025). The panel only renders once opened, so we open it programmatically, then read it.
// The timedtext API needs a PO token and get_transcript is behind Bot Guard, so the panel
// DOM is the only reliable source.
function getTranscriptFromDOM() {
  const segs = document.querySelectorAll('transcript-segment-view-model');
  if (!segs.length) return null;
  const result = [];
  for (const seg of segs) {
    const timeEl = seg.querySelector('.ytwTranscriptSegmentViewModelTimestamp');
    const textEl = seg.querySelector('.ytAttributedStringHost');
    if (!timeEl || !textEl) continue;
    const text = textEl.textContent.trim().replace(/\s+/g, ' ');
    if (!text) continue;
    const parts = timeEl.textContent.trim().split(':').map(Number);
    const start = parts.length === 3
      ? parts[0] * 3600 + parts[1] * 60 + parts[2]
      : parts[0] * 60 + (parts[1] || 0);
    result.push({start, text});
  }
  return result.length ? result : null;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// Opens YouTube's transcript engagement panel so the segments render in the DOM.
async function openTranscriptPanel() {
  if (getTranscriptFromDOM()) return true;
  let sec = document.querySelector('ytd-video-description-transcript-section-renderer');
  if (!sec) {
    // The transcript section lives in the description, which may need expanding first.
    const expand = document.querySelector('ytd-watch-metadata #expand, tp-yt-paper-button#expand, #description-inline-expander');
    if (expand) { expand.click(); await sleep(600); }
    sec = document.querySelector('ytd-video-description-transcript-section-renderer');
  }
  if (!sec) { console.log('[reeLm] open: transcript section not found'); return false; }
  const btn = sec.querySelector('button');
  if (!btn) { console.log('[reeLm] open: show-transcript button not found'); return false; }
  btn.click();
  for (let i = 0; i < 25; i++) {
    await sleep(250);
    if (getTranscriptFromDOM()) return true;
  }
  console.log('[reeLm] open: timed out waiting for segments');
  return false;
}

// YouTube renders every engagement panel (Comments, Chapters, Transcript, "In this
// video", …) in one container and toggles them via a `visibility` attribute. A plain
// `document.querySelector` returns the FIRST panel (a hidden placeholder), so close
// logic must target the panel that is actually EXPANDED.
function openEngagementPanel() {
  const panels = document.querySelectorAll('ytd-engagement-panel-section-list-renderer');
  for (const p of panels) {
    if ((p.getAttribute('visibility') || '').toLowerCase().includes('expanded')) return p;
  }
  return null;
}

function findCloseButton() {
  const ep = openEngagementPanel();
  if (!ep) return null;
  const results = [];
  function search(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('[aria-label="Close"], [aria-label="close"], [title="Close"], [title="close"]').forEach((el) => results.push(el));
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) search(el.shadowRoot);
    }
  }
  search(ep);
  return results[0] || null;
}

function isPanelHidden() {
  return !openEngagementPanel();
}

// Close the transcript panel if we opened it (restore the user's view).
async function closeTranscriptPanel() {
  await sleep(1000); // delay close 1s so the panel finishes sliding in before we click
  for (let i = 0; i < 2; i++) {
    if (isPanelHidden()) break;
    const close = findCloseButton();
    if (!close) { console.log('[reeLm] close: close button NOT found'); break; }
    const target = close.tagName === 'BUTTON' ? close : (close.querySelector('button') || close);
    target.click();
    console.log('[reeLm] close: clicked', target.tagName, close.getAttribute('aria-label') || close.getAttribute('title') || '');
    await sleep(300);
  }
  const ep = openEngagementPanel();
  console.log('[reeLm] close: visibility now', ep ? ep.getAttribute('visibility') : 'none open');
}

async function uploadTranscript(videoId) {
  let segments = getTranscriptFromDOM();
  if (!segments) {
    await openTranscriptPanel();
    segments = getTranscriptFromDOM();
  }
  console.log('[reeLm] segments:', segments ? segments.length : 0);
  if (segments && segments.length) {
    showToast(`Indexed ${segments.length} transcript lines`);
    chrome.runtime.sendMessage({type: 'transcript', data: {videoId, segments}});
  } else {
    showToast('No transcript found for this video', 'error');
  }
  // Always restore a closed panel. Segments linger in the DOM after a previous
  // close, so "segments present" can't tell us whether we opened it — just always
  // close (closeTranscriptPanel no-ops when the panel is already hidden).
  await closeTranscriptPanel();
}

function showToast(msg, type = 'ok') {
  document.getElementById('yt-search-host')?.remove();

  // Shadow DOM isolates the toast from YouTube's CSS and MutationObservers
  const host = document.createElement('div');
  host.id = 'yt-search-host';
  const shadow = host.attachShadow({mode: 'closed'});

  const style = document.createElement('style');
  style.textContent = `
    .toast {
      position: fixed;
      top: 72px;
      right: 20px;
      z-index: 2147483647;
      background: ${type === 'error' ? '#c0392b' : '#1a1a2e'};
      color: #fff;
      padding: 10px 18px;
      border-radius: 6px;
      font: bold 13px/1.4 sans-serif;
      box-shadow: 0 4px 14px rgba(0,0,0,.45);
      opacity: 1;
      transition: opacity .3s ease;
    }
  `;

  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;

  shadow.appendChild(style);
  shadow.appendChild(el);
  document.documentElement.appendChild(host);

  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => host.remove(), 300);
  }, 2700);
}
