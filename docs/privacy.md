# reeLm — Privacy Policy

_Last updated: 2026-12-02_

reeLm is a Chrome extension that saves YouTube videos you bookmark with **Shift+Y** and indexes their transcripts so you can search across them later.

## What data is collected

When you press **Shift+Y** on a YouTube video, reeLm reads the video's **title** and **transcript** and stores them locally in your browser. Nothing is uploaded anywhere.

## Where the data goes

**Nowhere except your own browser.** Specifically:

- **Storage:** IndexedDB in your Chrome profile, under the reeLm extension origin. Two local object stores: `videos` (one record per saved video — title and save time) and `segments` (transcript text with timestamps).
- **Search:** performed entirely inside the extension's background worker using an in-memory index rebuilt from that local storage.

No data is sent to reeLm's developer, to any analytics service, or to any third-party server. There is no telemetry, no account system, no cloud sync, and no advertising.

Your library is **not synced or backed up**. It exists only in the browser profile where you saved it.

## Network access

reeLm's content script runs only on `youtube.com` pages you are already viewing, where it reads the transcript from the page itself. It makes no network requests of its own to any server — not to reeLm's developer, and not to any third party.

## How to delete your data

Either method is permanent and cannot be undone. There is no backup.

1. Open the extension's **Options** page and click **Wipe all saved videos** — deletes every saved video and transcript from local storage.
2. Remove the extension from `chrome://extensions` — this deletes reeLm's IndexedDB entirely.

## Contact

Source code: <https://github.com/Woodman11/reelm>

Issues and questions: <https://github.com/Woodman11/reelm/issues>

Chrome Web Store listing: <https://chromewebstore.google.com/detail/reelm/ldddhlkkgdipacjfljfjkkfhapkgfjkb>

## Credits

Extension icon: ["Search Video"](https://thenounproject.com/icon/4345473/) by [Injamamul hoq miraz](https://thenounproject.com/mirazhosen10/) from [The Noun Project](https://thenounproject.com), used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Mirrored from the original.
