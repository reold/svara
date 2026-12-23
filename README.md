# Svara

> Purpose: human/public overview. Project context (what/when/where/how/why):
> `CONTEXT.md`. Instructions for coding agents: `AGENTS.md`.

Advanced mobile music player by Reold. Live: https://reold.github.io/svara/

Svara is an installable PWA with a YouTube-Music-style interface (recreated
from reverse-engineering measurements; no Google assets or branding) and real
music data underneath.

## Features

- Real JioSaavn catalogue and playback: Home, Search, Library, artist, album,
  playlist and category pages, charts and trending — no fake catalog.
- Staged drag player sheet with queue/lyrics/related, swipe between tracks,
  marquee titles, artwork-tinted surfaces.
- Song/Video switcher (cached re-benchmark: 96.2% precision, 89.5% recall,
  80% coverage on 100 songs; cache-only caveat) that only appears when a strict matcher confidently
  finds the official YouTube video.
- YouTube video search source (All / JioSaavn / YouTube toggle, JioSaavn
  default): badged Song/Video rows, official embed playback in the square
  frame, mixed queue. Download is hidden for YouTube items.
- Synced lyrics with word-level karaoke highlighting from multiple sources
  (LyricsDB, Unison, LRCLIB, JioSaavn), including Malayalam coverage.
- Autoplay radio, queue regeneration chips, like/dislike with a real local
  dislike blacklist, playlists, Mixes, sleep timer, share deep links.
- OPFS downloads with offline playback; history, liked songs and playlists
  persisted locally; config export/import.
- PWA: installable, offline shell, update prompt that never reloads
  mid-playback, MediaSession lock-screen controls.

## Screenshots

| Home | Search | Player | Library |
|---|---|---|---|
| ![Home](docs/screenshots/home.jpg) | ![Search](docs/screenshots/search.jpg) | ![Player](docs/screenshots/player.jpg) | ![Library](docs/screenshots/library.jpg) |

> 📸 These screenshots are from an older build — the app has moved on a bit
> since. Fresh ones (including queue, lyrics and desktop player) are coming
> before Jan 2027. No one's waiting on them, but they'll get here.

## Architecture

- Single-file vanilla HTML/CSS/JS (`index.html`) + root `sw.js`,
  `manifest.webmanifest`, `icons/svara.svg`. No framework, no build step —
  chosen for the fastest runtime and compositor-smooth animation.
- JioSaavn origin APIs via the owner's `svara-integrations` proxy.
- Lyrics stack: LyricsDB → Unison → LRCLIB → JioSaavn plain, cached locally.
- State: versioned config JSON in OPFS with a localStorage boot mirror;
  downloads in OPFS.

## Development and deploy

- Work preview-first; deploy in batches. Deploy = push `index.html` + `sw.js`
  (cache version bumped) to `main` and `gh-pages` roots, then verify the live
  site (size, title, service-worker version, manifest, icon).
- `reold/svara-test` is the former test deployment, kept as-is and no longer
  updated (since 2026-12-20).
- Previous Svelte app preserved on `archive/pre-test-main-2026-12-20`
  (source) and `archive/pre-test-gh-pages-2026-12-20` (built site).
- Contributors and coding agents: read `CONTEXT.md` (what/when/where/why)
  and `AGENTS.md` (binding working rules) before changing anything.

## Status

Personal project under active development. No licence is granted by this
README; all rights reserved by the owner unless a licence file says otherwise.
Music data and artwork belong to their respective rights holders.
