<div align="center">

# reeLm

**Full-text search across every YouTube video you've ever saved.**

[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Chrome%20(macOS%2FWindows%2FLinux)-lightgrey?logo=googlechrome&logoColor=white)](https://github.com/Woodman11/reelm)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-add%20to%20Chrome-red?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/reelm/ldddhlkkgdipacjfljfjkkfhapkgfjkb)
[![Home network security scan](https://img.shields.io/badge/reelm.ca-home%20network%20security%20scan-red)](https://reelm.ca)

Press **Shift+Y** while watching any YouTube video. reeLm captures the transcript and stores it in your browser. Search any phrase you remember — across your entire saved library — and jump to the exact second it was said.

[![reeLm demo video](https://img.youtube.com/vi/4G9BtYasf94/maxresdefault.jpg)](https://www.youtube.com/watch?v=4G9BtYasf94)

</div>

---

## Why reeLm?

You've watched thousands of hours of YouTube — tutorials, talks, interviews, lectures. You vaguely remember a technique, a quote, or a statistic but can't find which video or which moment.

reeLm solves this with one keypress. Save a video in under a second; search your entire library in milliseconds.

## Features

- **Shift+Y to save** — one keystroke on any YouTube watch page indexes the full transcript
- **Instant full-text search** — MiniSearch in the service worker, sub-millisecond queries across thousands of videos
- **Jump to the second** — click any result to resume playback at the exact spoken word
- **100% local** — no cloud, no account, no API key; your data never leaves your browser
- **No install friction** — no server, no Homebrew, no CLI; runs on any Chrome on any OS

## How it works

```text
[Chrome extension] ──Shift+Y──▶ IndexedDB (videos + segments) ──▶ MiniSearch (full-text index)
```

The extension runs entirely in the browser. On Shift+Y it opens YouTube's transcript panel, reads the rendered segments, and stores them in IndexedDB. A MiniSearch index built in the service worker powers full-text search. The transcript is read from YouTube's own transcript panel DOM because the caption APIs are bot-walled.

---

## Requirements

| Requirement | Details |
|-------------|---------|
| **Browser** | Google Chrome or any Chromium browser (Edge, Brave, Arc, …) that loads MV3 extensions |
| **OS** | macOS, Windows, or Linux |

No server, no Homebrew, no yt-dlp.

---

## Install

### Chrome Web Store (recommended)

1. [Add to Chrome](https://chromewebstore.google.com/detail/reelm/ldddhlkkgdipacjfljfjkkfhapkgfjkb)
2. Open any YouTube video and press **Shift+Y**
3. Pin the reeLm icon for one-click popup search

### Load unpacked (any OS)

1. Get the `extension/` folder — clone this repo, or copy the folder to the machine
2. Chrome → `chrome://extensions` → toggle **Developer mode** ON (top-right)
3. Click **Load unpacked** → select the `extension/` folder
4. Open a fresh YouTube tab and press **Shift+Y**

> After editing the extension, reload it (Remove → Load unpacked) and open a NEW YouTube tab — content scripts only inject into fresh tabs.

---

## Usage

| Action | How |
|--------|-----|
| Save a video | **Shift+Y** on any `youtube.com/watch?v=…` page |
| Search | Click the extension icon → type your query |
| Library stats / wipe | Extension options page |

### Optional Go CLI (legacy)

The repo also contains a legacy Go CLI (`reelm serve|maintain|search`) for power users. It is **not required** — the extension is fully self-contained.

---

## Privacy & data

Everything stays in your browser. The only outbound traffic is to `youtube.com` to read transcripts.

| Data | Location |
|------|---------|
| Videos + transcripts | IndexedDB in your Chrome profile |

**To remove everything:** open the extension options page and use **Wipe**, or remove the extension from `chrome://extensions` (this deletes its IndexedDB).

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Shift+Y does nothing | Reload the YouTube tab (content scripts only inject into fresh tabs); confirm the extension is loaded |
| Saves work but transcripts never index ("0 / N") | The video may have no captions — try one you know has a transcript |
| Transcript panel stays open after saving | Known issue — close it manually |

---

## Install from source

```bash
git clone https://github.com/Woodman11/reelm
```

Then load the `extension/` folder unpacked (see above). No build step.

---

## Codebase overview

| Path | Purpose |
|------|---------|
| `extension/` | The extension — manifest, content/background/popup/options scripts, MiniSearch bundle |
| `extension/background.js` | Service worker: IndexedDB storage + MiniSearch index + message handlers |
| `extension/content.js` | Shift+Y capture + transcript-panel DOM reading |
| `main.go`, `server.go`, `search.go`, `maintain.go`, `db.go`, `ytdlp.go` | Optional legacy Go CLI (not required) |

---

## License

MIT © James Woods

---

## Credits

Extension icon: the reeLm favicon from [reelm.ca](https://reelm.ca).

## Related

[reeLm — free home network security scan](https://reelm.ca) — see what the internet sees about your home connection: open ports, exposed cameras, and leaked passwords in a plain-English report.
