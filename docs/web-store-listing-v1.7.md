# reeLm — Chrome Web Store Listing (v1.7, corrected)

Corrected copy for republishing v1.7. Changes vs the live v1.5 listing:
- "small local Python server" -> Go (the backend was rewritten in Go between v1.5 and v1.7)
- added the first-run onboarding flow (new in v1.7)
- transcript is read from the page DOM (the timedtext API path broke and was replaced)
- corrected the Homebrew install commands

---

## Item name (max 75)
reeLm

## Summary (max 132)
Save YouTube videos with Shift+Y, then full-text search every spoken word
across your library. 100% local, no cloud, no account.

## Category
Productivity

## Description (long)

reeLm turns YouTube into a searchable personal library.

Press **Shift+Y** while watching any YouTube video and reeLm saves it. In the
background it grabs the transcript and indexes every spoken word with SQLite
FTS5. Open the popup later, type a phrase, and jump straight to the moment in
the video where someone said it.

**Why it exists**
YouTube's own search only matches titles and descriptions. If you remember a
phrase from a tutorial you watched months ago but not the channel or title,
you're stuck scrubbing. reeLm fixes that.

**How it works**

- Shift+Y on any youtube.com/watch page -> a toast confirms the save
- A small local server on 127.0.0.1:7799 (installed separately) reads the
  transcript from the page and writes it to a SQLite database on your machine
- Click the reeLm icon -> type a phrase -> results link straight to the
  spoken-word timestamp on YouTube

**Local-first, no cloud**
reeLm has no account system, no telemetry, no analytics, and no servers we
control. Your saved videos and transcripts live in
`~/Library/Application Support/Reelm/videos.db` on your own computer. The only
network traffic is (1) the local 127.0.0.1 server and (2) youtube.com itself
when you save.

**Requires the reeLm helper (macOS)**
The extension is the front end; the indexing happens in a small Go service you
install via Homebrew:

```bash
brew tap Woodman11/reelm
brew install reelm
brew services start reelm
```

On first run, a short onboarding page walks you through the setup and the macOS
permission prompts (firewall and background-login items).

Free and open source. Full source, install instructions, and privacy policy:
<https://github.com/Woodman11/reelm>

---

## Permission justifications (updated for v1.7)

- `host_permissions: *://*.youtube.com/*` — the content script runs on YouTube
  watch pages to capture URL/title/timestamp on Shift+Y. Nothing is read until
  the user presses the shortcut.
- `host_permissions: http://localhost:7799/*` — the local Go server (installed
  separately) is the indexing/search backend; the extension POSTs saves and
  GETs results from it. No remote server is contacted.
- Content script — listens for Shift+Y and reads the transcript from the page
  DOM (no longer uses the timedtext API).
- Background service worker — relays saves/results between the content script
  and the local server.

## Privacy practices

- Web history: Yes, local only — URLs of videos the user explicitly saves are
  written to the local SQLite DB; not transmitted off-device.
- Website content: Yes, local only — titles + transcripts of saved videos are
  indexed locally; not transmitted off-device.
- Everything else: No.

Certifications (all three):
- [x] I do not sell or transfer user data to third parties
- [x] I do not use or transfer user data for purposes unrelated to single purpose
- [x] I do not use or transfer user data to determine creditworthiness/lending

---

## Before republishing (release checklist)

- [ ] Tag the current code (e.g. v1.7.0) — the repo HEAD is untagged; the latest
      tag is still v0.2.6.
- [ ] Update the Homebrew formula (homebrew-reelm/Formula/reelm.rb) to the new
      tag + fresh sha256 — it currently points at v0.2.6.
- [ ] Rebuild the extension zip from `extension/` and upload it as v1.7.
- [ ] Update the store description to the copy above (Python -> Go fix).
