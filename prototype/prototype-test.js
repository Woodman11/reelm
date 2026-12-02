'use strict';

// Spike: prove the extension-only architecture works end-to-end.
// IndexedDB (in-memory via fake-indexeddb) -> MiniSearch index -> query.
// Uses sample transcripts; does NOT touch the running server or videos.db.

require('fake-indexeddb/auto');
const db = require('./db');
const { buildIndex, search } = require('./search');

function fmtSecs(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${m}:${String(ss).padStart(2, '0')}`;
}

async function main() {
  await db.clearAll();

  const videos = [
    { videoId: 'wat-heater-1', title: 'Water Heater Maintenance: Replacing the Anode Rod' },
    { videoId: 'homenet-1', title: 'Home Networking Basics: Router, DHCP and Port Forwarding' },
    { videoId: 'cooking-1', title: 'Sourdough Starter from Scratch' },
  ];
  for (const v of videos) await db.putVideo(v);

  await db.putSegments('wat-heater-1', [
    { start: 42, text: 'the anode rod is the sacrificial metal that protects your tank from corrosion' },
    { start: 95, text: 'turn off the cold water and drain a few gallons before you unscrew the anode' },
    { start: 130, text: 'if the rod is down to bare wire, it is time to replace it' },
    { start: 210, text: 'sediment builds up at the bottom and makes a popping sound when it heats' },
  ]);
  await db.putSegments('homenet-1', [
    { start: 12, text: 'your router hands out IP addresses using a service called DHCP' },
    { start: 88, text: 'port forwarding lets an outside connection reach a specific device on your LAN' },
    { start: 150, text: 'the firewall drops unsolicited inbound traffic by default' },
    { start: 240, text: 'change the default admin password the day you plug it in' },
  ]);
  await db.putSegments('cooking-1', [
    { start: 30, text: 'mix equal parts flour and water and let the wild yeast take over' },
    { start: 75, text: 'discard half the starter each day before you feed it again' },
  ]);

  const videosStored = await db.getAllVideos();
  const segmentsStored = await db.getAllSegments();
  console.log(`Stored ${videosStored.length} videos, ${segmentsStored.length} segments in IndexedDB.\n`);

  const index = buildIndex(videosStored, segmentsStored);
  console.log(`MiniSearch indexed ${index.documentCount} documents.\n`);

  const queries = ['anode rod', 'port forwarding', 'wild yeast', 'password', 'corrosion', 'DHCP'];
  for (const q of queries) {
    const results = search(index, q);
    console.log(`Query: "${q}"  -> ${results.length} hit(s)`);
    for (const r of results.slice(0, 3)) {
      console.log(`    [${r.videoId}] ${fmtSecs(r.start)}  score=${r.score.toFixed(2)}  "${r.text}"`);
    }
    console.log();
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
