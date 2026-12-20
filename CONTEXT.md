# Svara — Project Context

## Identity
- Svara (AMMP) is an installable music PWA: Svelte 5 (runes) + Vite 6 + TypeScript, plain component-scoped CSS.
- Repo: `/home/reold/Documents/code/24E/svara/frontend` (git remote `origin = https://github.com/reold/carter.git`).
- Tailwind was removed. Do **not** reintroduce Tailwind or utility classes.
- Backend pieces live outside this repo: JioSaavn API for search/streaming and `svara-integrations/` (yt-dlp downloads).

## Live deployments
- GitHub Pages: https://reold.github.io/svara/ — built with `npm run build:ghp` (`BASE="/svara/"`, `DIR="dist"`), published to branch `gh-pages`.
- Cloudflare Pages: https://svra.pages.dev/ — built with `npm run build:cfp` (`BASE="/"`, `DIR="cfp-dist"`), published to branch `cf-pages`.
- `.env.ghp` and `.env.cfp` hold those `BASE`/`DIR` values. Built output (`dist`, `cfp-dist`, `dev-dist`) is git-ignored.
- `npm run bandd` = `build` (both targets) then `deploy` (clean cache, push `dist` to `gh-pages`, push `cfp-dist` to `cf-pages`). Run it only after `npm run check` passes.

## PWA / caching
- `vite.config.ts` uses `vite-plugin-pwa` (`generateSW`, `registerType: "prompt"`); service worker registration is manual in `src/main.ts`.
- **Bump `workbox.cacheId`** (currently `svara-v15`) on every deploy that changes assets. The SW is loaded with `?v=__SW_BUILD__`, and `public/force-update.js` is imported by the generated worker.
- Precache covers `js,css,html,ico,png,svg,ttf` and ignores the `windows11/`, `android/`, `ios/` icon folders; images are runtime-cached with NetworkFirst (`svara-images`).
- Manifest is generated inline in `vite.config.ts` (icons are scanned from `public/{windows11,ios,android}`).

## Commands
- `npm run dev` — Vite dev server. The shared instance is usually running at `http://127.0.0.1:5173/` (`--host 127.0.0.1`).
- `npm run check` — `svelte-check` + `tsc -p tsconfig.node.json`. Must pass before committing.
- `npm run build:ghp` / `npm run build:cfp` / `npm run build` — production builds.
- `npm run bandd` — build both targets and deploy both branches.
- `npm run deploy:ghp`, `npm run deploy:cfp`, `npm run clean-cache` — individual deploy steps.

## Architecture map
- `src/main.ts` — mounts `App` on `#app`, applies `html.dark` from `prefers-color-scheme` (live listener), cleans `?v=` params, registers the service worker and update toast.
- `src/App.svelte` — hash router (`home`, `dash`, `geet`, `auth`, `experiment`; `#dash/track/<id>` deep link), global `<Toasts />`, lazy route components, and the module-level **modal registry** (`registerModal`, `isTopModal`, `getModalIndex`, `hasOpenModal`). Opening a modal pushes a history entry; the back button (popstate) closes the topmost registered modal. Each modal id must be registered exactly once — never conditionally mount two copies of an ActionSheet with the same id.
- `src/store.svelte.ts` — `ViewInfo` (writable store): `sheets {actions, selectPlaylist, queue, track, jam}`, `select.track`, `tab`; `TabEnum`; `P2PInfo`.
- `src/player.svelte.ts` — audio element, queue, play/pause/seek, queue mutation, color extraction (lazy `colorthief`), lyrics loading, JAM sync hooks. `PlayerInfo` includes `prevColors`/`colorFade` for cross-fading track backgrounds.
- `src/source.svelte.ts` — JioSaavn search/fetch/decrypt (lazy `node-forge`).
- `src/storage.svelte.ts` — OPFS-backed config and library (`useLibrary.liked/playlist/recent`). Config file: OPFS `reold-app-ammp/config.json`; shape `{version:0, connections, preferences, library:{playlists, liked, recentlyPlayed}}`.
- `src/services.svelte.ts` — PeerJS P2P JAM sync.
- `src/pages/dash/Dash.svelte` — dashboard shell: lazy tabs, mini-player, fullscreen player, queue/lyrics tail, Sheets.
- `src/pages/dash/Lyrics.svelte` — synced lyrics; auto-follow, click-to-seek, user-scroll immersive mode.
- `src/pages/dash/TrackActions.svelte`, `SelectPlaylist.svelte`, `Queue.svelte` — track "more options" sheet, add-to-playlist sheet, queue sheet.
- `src/components/ActionSheet.svelte` — bottom action sheet with modal registration, focus trap, drag-to-dismiss, managed CSS enter/exit transitions. Always mount it and drive it through `bind:visible`.
- `src/components/Sheet.svelte` — taller sheet used by Queue / library sheets.
- `src/app.css` — reset, dark class, 420px desktop column (`#app`), view-transition timing, reduced-motion view-transition rules, shared icon-size helpers.

## Player & UI behavior notes
- Mini-player → fullscreen uses `document.startViewTransition` with `flushSync` when supported; `player-thumbnail`, `player-title`, `player-artist` share `view-transition-name`s between the two views. When unsupported, the fullscreen view uses a CSS `trackEnter` fallback animation. There is no drop transition on the track view (it would conflict with the view transition).
- The fullscreen `.track-view` is `position: fixed; inset: 0` so it covers the whole viewport on desktop (escaping the 420px column) and all scroll positions. `.track-bg` is also fixed full-viewport. `.track-view-inner` is the scroll container; player content is capped at readable widths while `.tail-content` / lyrics are full-bleed.
- Lyrics are always a dark panel with light text, regardless of `html.dark`. When a cover image is present, the backdrop is the blurred album art (`lyrics-art`, opacity 0.85) under a tint that starts with solid `--lyr-secondary` track color at the top and fades toward transparent by the bottom, revealing the blurred cover; a subtle dark scrim keeps text readable. Without an image, it falls back to the solid dark tint. Color and image changes crossfade over 4s. Auto-follow scrolls the list programmatically; only real user scroll intent (wheel / touch drag / scroll keys) switches to immersive full-screen. Programmatic scrolling and click-to-seek never enter immersive. Escape exits immersive first, then closes the player; open action sheets keep priority. The "Lyrics · Powered by LRCLIB" header is shown only in immersive mode; inline lyrics rely on the Queue/Lyrics tab selector. Immersive mode shows a full-width top mini-player (cover, title, artist, play/pause, next, progress) above the lyrics.
- Liked heart stays `#ef4444` in dark mode (rule ordering in `Dash.svelte` matters).
- Icons: inline 24×24 SVG, `fill="none"` + `stroke="currentColor"` with round caps/joins (or solid fill for active play/heart states), `aria-hidden="true"` when decorative. Avoid text glyphs (`▶ × ↑ ↓ ↗`) for controls.
- ActionSheet handoff: TrackActions "Add to playlist" closes actions and opens SelectPlaylist in one step. Both sheets are always mounted exactly once in Dash.

## Verification
- Browser helpers and prior scripts: `/home/reold/Documents/code/24E/svara/verify/tools/` (Puppeteer with `puppeteer-core`, `/usr/bin/chromium`, `headless: 'new'`, `--no-sandbox --disable-gpu --autoplay-policy=no-user-gesture-required --mute-audio`).
- Use a fresh temp workspace per run (e.g. `/tmp/svara-verify-<n>`), symlinking `node_modules` from the tools folder; don't reuse old `/tmp/svara-verify-*` directories.
- Seed fixtures before load: `localStorage` `cache-search-*` for search results; OPFS `reold-app-ammp/config.json` for library/liked/playlists. Library plays use `{url, meta:{id,title,img,artist,album,colors:{primary,secondary},lyrics:{type:'synced',content:[{time,text}],id}}}`. Fake audio URLs may fail — expected, filter those errors.
- Viewports: mobile 390×844 (`isMobile`, `hasTouch`) and desktop 1280×800; emulate light and dark via `emulateMediaFeatures([{name:'prefers-color-scheme', value:'light'|'dark'}])`.
- Check behavior at mid-transition, on reverse, and under reduced motion, in light and dark, mobile and desktop.

## Git workflow
- `main` is the source branch; `gh-pages` and `cf-pages` are deploy branches written by `gh-pages`.
- Re-check remote refs before pushing; commit source changes first, then deploy.
