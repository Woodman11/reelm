'use strict';

// Drives the REAL extension/background.js (serverless) through its message
// handler with a mocked chrome.runtime and real IndexedDB (fake-indexeddb)
// + real MiniSearch, to prove the full save -> transcript -> search -> stats
// -> wipe flow works without a server.

require('fake-indexeddb/auto');
const fs = require('fs');
const path = require('path');

global.MiniSearch = require('minisearch');
global.importScripts = () => {}; // minisearch is provided above

let handler = null;
global.chrome = {
  runtime: {
    onMessage: { addListener: (fn) => { handler = fn; } },
  },
};

const bgPath = path.join(__dirname, '..', 'extension', 'background.js');
eval(fs.readFileSync(bgPath, 'utf8'));

function send(msg) {
  return new Promise((resolve) => {
    const returned = handler(msg, {}, resolve);
    if (returned === true) {
      // async handler will call resolve later
    } else if (returned === undefined) {
      resolve({ ok: true, no_response: true });
    }
  });
}

async function main() {
  // save video 1
  console.log('save v1:', JSON.stringify(await send({ type: 'save', data: { videoId: 'wat1', currentTime: 42, title: '(2) Water Heater - Anode Rod' } })));
  // save video 1 again (should be "Already saved")
  console.log('save v1 again:', JSON.stringify(await send({ type: 'save', data: { videoId: 'wat1', currentTime: 42, title: '(2) Water Heater - Anode Rod' } })));
  // transcript v1
  await send({ type: 'transcript', data: { videoId: 'wat1', segments: [
    { start: 10, text: 'the anode rod protects the tank from corrosion' },
    { start: 60, text: 'drain a few gallons before you unscrew the anode' },
  ] } });
  // save + transcript video 2
  await send({ type: 'save', data: { videoId: 'homenet1', currentTime: 5, title: 'Home Networking Basics' } });
  await send({ type: 'transcript', data: { videoId: 'homenet1', segments: [
    { start: 5, text: 'your router hands out addresses with DHCP' },
  ] } });

  console.log('stats:', JSON.stringify(await send({ type: 'stats' })));
  console.log('search "anode":', JSON.stringify(await send({ type: 'search', query: 'anode' })));
  console.log('search "dhcp":', JSON.stringify(await send({ type: 'search', query: 'dhcp' })));
  console.log('search "zzz":', JSON.stringify(await send({ type: 'search', query: 'zzz' })));
  console.log('wipe:', JSON.stringify(await send({ type: 'wipe' })));
  console.log('stats after wipe:', JSON.stringify(await send({ type: 'stats' })));
}

main()
  .then(() => process.exit(0))
  .catch((e) => { console.error(e); process.exit(1); });
