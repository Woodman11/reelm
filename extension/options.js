'use strict';

const $stats = document.getElementById('stats');
const $status = document.getElementById('status');
const $btn = document.getElementById('wipe');
const $version = document.getElementById('version');

$version.textContent = 'v' + chrome.runtime.getManifest().version;

function loadStats() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'stats' }, (resp) => {
      if (resp && resp.ok) {
        $stats.innerHTML =
          `<span class="indexed">${resp.indexed}</span> of ` +
          `<span class="total">${resp.total}</span> saved videos have transcripts.`;
        $btn.disabled = resp.total === 0;
        resolve(resp);
      } else {
        $stats.textContent = 'Library unavailable.';
        $btn.disabled = true;
        resolve(null);
      }
    });
  });
}

function wipe() {
  chrome.runtime.sendMessage({ type: 'stats' }, (stats) => {
    if (!stats || !stats.ok || stats.total === 0) return;

    const ok = confirm(
      `Delete all ${stats.total} saved videos and their transcripts?\n\n` +
        `This cannot be undone.`
    );
    if (!ok) return;

    $btn.disabled = true;
    $status.classList.remove('error');
    $status.textContent = 'Wiping…';

    chrome.runtime.sendMessage({ type: 'wipe' }, (resp) => {
      if (resp && resp.ok) {
        $status.textContent = `Wiped ${resp.deleted} videos.`;
        loadStats();
      } else {
        $status.classList.add('error');
        $status.textContent = `Error: ${(resp && resp.error) || 'wipe failed'}`;
        $btn.disabled = false;
      }
    });
  });
}

$btn.addEventListener('click', wipe);
loadStats();
