'use strict';

const qEl       = document.getElementById('q');
const btn       = document.getElementById('btn');
const status    = document.getElementById('status');
const results   = document.getElementById('results');
const statsEl   = document.getElementById('stats');
const healthDot = document.getElementById('health-dot');

// No server to check — always healthy. Show library stats.
chrome.runtime.sendMessage({ type: 'stats' }, (resp) => {
  healthDot.className = 'ok';
  if (resp && resp.ok) {
    statsEl.innerHTML = `<span class="indexed">${resp.indexed}</span> / ${resp.total} indexed`;
  } else {
    statsEl.textContent = '';
  }
});

function fmtTime(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function makeResultEl(r) {
  const a = document.createElement('a');
  a.className = 'result';
  a.href = r.url;
  a.target = '_blank';
  const date = r.savedAt
    ? new Date(r.savedAt * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) +
      ' ' +
      new Date(r.savedAt * 1000).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : '';

  const titleEl = document.createElement('div');
  titleEl.className = 'result-title';
  titleEl.textContent = r.title;

  const timeEl = document.createElement('div');
  timeEl.className = 'result-time';
  timeEl.textContent = `@ ${fmtTime(r.startSecs)}`;

  const dateEl = document.createElement('span');
  dateEl.className = 'result-date';
  dateEl.textContent = date;
  timeEl.appendChild(dateEl);

  a.appendChild(titleEl);
  a.appendChild(timeEl);
  return a;
}

function renderResults(items) {
  results.innerHTML = '';
  status.textContent = items.length ? `${items.length} result(s)` : 'No results found.';

  const groups = new Map();
  for (const r of items) {
    if (!groups.has(r.videoId)) groups.set(r.videoId, []);
    groups.get(r.videoId).push(r);
  }

  for (const hits of groups.values()) {
    results.appendChild(makeResultEl(hits[0]));

    if (hits.length > 1) {
      const rest = hits.slice(1);
      const folder = document.createElement('div');

      const toggle = document.createElement('div');
      toggle.className = 'folder-toggle';
      toggle.textContent = `▶  ${rest.length} more timestamp${rest.length > 1 ? 's' : ''} in this video`;
      folder.appendChild(toggle);

      const inner = document.createElement('div');
      inner.className = 'folder-inner';
      inner.style.display = 'none';
      for (const r of rest) inner.appendChild(makeResultEl(r));

      toggle.addEventListener('click', () => {
        const open = inner.style.display !== 'none';
        inner.style.display = open ? 'none' : 'block';
        toggle.textContent = `${open ? '▶' : '▼'}  ${rest.length} more timestamp${rest.length > 1 ? 's' : ''} in this video`;
        if (!open) toggle.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });

      folder.appendChild(inner);
      results.appendChild(folder);
    }
  }
}

function doSearch() {
  const q = qEl.value.trim();
  if (!q) return;
  status.textContent = 'Searching…';
  results.innerHTML = '';

  chrome.runtime.sendMessage({ type: 'search', query: q }, (resp) => {
    if (!resp || !resp.ok) {
      status.textContent = resp && resp.error ? `Error: ${resp.error}` : 'Search failed.';
      return;
    }
    renderResults(resp.results || []);
  });
}

btn.addEventListener('click', doSearch);
qEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doSearch();
});

document.getElementById('data-link').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// One-time gentle pin hint — only when unpinned, dismissible, no nagging.
const pinBanner = document.getElementById('pin-banner');
const pinDismiss = document.getElementById('pin-dismiss');

pinDismiss.addEventListener('click', () => {
  localStorage.setItem('reelm_pin_dismissed', '1');
  pinBanner.hidden = true;
});

if (!localStorage.getItem('reelm_pin_dismissed') && chrome.action && chrome.action.getUserSettings) {
  chrome.action
    .getUserSettings()
    .then((s) => { if (!s.isOnToolbar) pinBanner.hidden = false; })
    .catch(() => {});
}
