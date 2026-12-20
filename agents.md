# Svara — Agent Context

See `CONTEXT.md` for the full project/deployment/architecture reference. Quick facts:

## App
- Music PWA (Svelte 5 runes + Vite 6 + TypeScript, **plain component CSS — Tailwind has been removed; do not reintroduce it**).
- Repo: `/home/reold/Documents/code/24E/svara/frontend` (`origin = https://github.com/reold/carter.git`).
- Backend outside this repo: JioSaavn API for search/streaming and `svara-integrations/` (yt-dlp downloads for offline caching).
- Live: GitHub Pages https://reold.github.io/svara/ (branch `gh-pages`, built with `build:ghp`, base `/svara/`); Cloudflare Pages https://svra.pages.dev/ (branch `cf-pages`, built with `build:cfp`, base `/`).

## Key files
- `src/player.svelte.ts` — audio player, queue, lyrics, colors (lazy `colorthief`).
- `src/source.svelte.ts` — JioSaavn search, download URLs, DES-ECB decrypt (lazy `node-forge`).
- `src/services.svelte.ts` — PeerJS P2P JAM sync.
- `src/store.svelte.ts` — global UI state (`ViewInfo`, `TabEnum`, `P2PInfo`).
- `src/utils.svelte.ts` — throttling, color helpers, storage helpers.
- `src/storage.svelte.ts` — OPFS-backed config/library (`reold-app-ammp/config.json`).
- `src/App.svelte` — hash routing + modal history registry.
- `src/pages/dash/Dash.svelte`, `Lyrics.svelte`, `TrackActions.svelte`, `SelectPlaylist.svelte`, `Queue.svelte` — player UI and sheets.
- `src/components/ActionSheet.svelte`, `src/components/Sheet.svelte` — bottom sheets.
- `vite.config.ts` — PWA (Workbox) config + inline manifest.

## Commands
- `npm run check` — svelte-check + tsc. Must pass.
- `npm run build:ghp` / `npm run build:cfp` — production builds.
- `npm run build` — both.
- `npm run bandd` — build both and deploy to `gh-pages` + `cf-pages`.
- Bump `workbox.cacheId` in `vite.config.ts` on every deploy (currently `svara-v14`).

## Design/UI conventions
- Icons are inline 24×24 SVGs (Lucide-style): `fill="none"`, `stroke="currentColor"`, round caps/joins, `stroke-width` ~1.75–2, `aria-hidden="true"` when decorative. No text-glyph controls (`▶ × ↑ ↓ ↗`).
- Animate the object that changes; verify mid-transition, reverse, and `prefers-reduced-motion` both light and dark, mobile and desktop.
- ActionSheets are always mounted once and controlled via `bind:visible`; sheet transitions are managed in CSS. Duplicate modal ids collide in the modal registry.
- The mini-player → fullscreen player uses View Transitions (`flushSync`); the fullscreen player is `position: fixed; inset: 0` covering the whole desktop viewport, with `.track-view-inner` as the scroll container and fixed full-viewport background.
- Lyrics are always dark/light-text; when cover art exists the backdrop is blurred album art under a top solid track-color tint fading to transparent toward the bottom (subtle dark scrim for readability); falls back to solid dark tint without an image. Color/image changes crossfade over 4s. User-scroll enters immersive full-screen, programmatic auto-follow/seek never does; Escape exits immersive before closing the player. The "Lyrics · Powered by LRCLIB" header appears only in immersive mode, which also shows a full-width top mini-player; inline lyrics rely on the Queue/Lyrics tab selector.
- Restoring a track from a `#dash/track/<id>` deep link on reload opens the player paused (`playback.play(meta, url, true, false)` in `openSharedTrack`) — never call `audioElm.play()` without a user gesture. Fullscreen player top scrim strengthens on scroll and resets on open (`trackScrolled`).
- Desktop app column is 420px wide via `#app`; the fullscreen player and immersive lyrics intentionally escape it.

## History / completed work
- Tailwind removal is complete — all components use scoped CSS. (Old notes about `@apply @reference` and component-by-component migration are obsolete.)
- Build/type fixes: ColorThief/appendQueue/source colors/Search optional chaining/Geet null handling; lazy `node-forge` and `colorthief`; reduced SW precache by ignoring icon dirs and runtime-caching images; removed duplicate `decryptURL` helper.
- Recent UI pass: coherent mini-player → fullscreen transition, dark-mode liked-heart color, smooth ActionSheet dim/blur open/close with managed mounting, full-viewport player + lyrics overhaul (dark scrim, centered full-bleed lyrics, user-scroll immersive mode, SVG close/queue controls).

## Open review notes (low priority)
- `services.svelte.ts` still has verbose P2P `console.log` debug calls; could be cleaned.
- Geet.svelte uses forge for SHA-256 inside the lazy Geet route chunk — acceptable.
- Search input relies on a 1s throttle rather than debounce.

## Notification system (base server = RServe)
- RServe supports multi-app push: subscriptions carry an `app` column; `POST /api/push/subscribe` accepts `app`; `POST /api/push/send` (admin session, redicrafty only) dispatches to subscribers filtered by app.
- Svara subscribes to RServe push with `app: "svara"` (best-effort, only if permission already granted).
- RServe web nav has a send/dispatch button visible only for redicrafty@gmail.com.

## Reusable RServe features (for reference)
RServe is a separate app (AI-agent tasks, Google sign-in, push). Reusable patterns:
- PWA version caching: bump `workbox.cacheId` on deploy to force updates (Svara does this, currently `svara-v14`; update prompts are handled in `src/main.ts`).
- Fetch retry + visibility delay for WebKit "Load failed" (optional).
- Push notifications via RServe's worker (Svara only subscribes best-effort; no push server of its own).
- Anonymous client error log: RServe has `GET /api/client-errors` (no msg/stack).
- Redirect-mode Google sign-in if accounts are ever added (Svara currently has no accounts).

Decisions: apply none of the iOS-specific fixes. No waitlist/admin, no cross-site auth cookie, no Google sign-in in Svara.

## Reusable auth from reold-shared (`/home/reold/Documents/code/lts/reold-shared`)
- `DiscordSignin.svelte` + `auth.ts` exported from `src/lib/index.ts`.
- Backed by `https://auth.reold.workers.dev` (Discord OAuth via popup + redirect fallback).
- Provides `initAuth`, `processAuthFromUrl`, `startDiscordAuthPopup`, `logout`, `currentUser` store.
- Not wired into Svara; available if accounts/login are ever needed.
