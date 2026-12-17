# Svara — Agent Context

## App
- Music PWA (Svelte 5 + Vite + Tailwind v4). Repo: `/home/reold/Documents/code/24E/carter/frontend`.
- Backend: separate `svara-integrations/` (yt-dlp for downloads) and JioSaavn API for search/streaming.
- Deploy: GitHub Pages (`build:ghp`, base `/svara/`) and Cloudflare Pages (`build:cfp`).

## Key files
- `src/player.svelte.ts` — audio player, queue, lyrics, colors. Uses colorthief lazily.
- `src/source.svelte.ts` — JioSaavn search, download URLs, DES-ECB decrypt (node-forge lazy).
- `src/services.svelte.ts` — PeerJS P2P JAM sync.
- `src/store.svelte.ts` — global UI state (ViewInfo).
- `src/utils.svelte.ts` — throttling, color helpers, storage.
- `src/storage.svelte.ts` — OPFS offline cache.
- `vite.config.ts` — PWA (workbox) config.

## Commands
- `npm run check` — svelte-check + tsc. Must pass.
- `npm run build:ghp` / `build:cfp` — builds.
- `npm run build` — both.

## Recent optimization work
- Fixed build (Tailwind `@apply` @reference in TrackActions.svelte).
- Fixed 7 TS errors (ColorThief, appendQueue meta, source `color`→`colors`, Search optional chaining, Geet null).
- Lazy-loaded node-forge (ssh chunk, 276 KB) and colorthief (8.8 KB) via dynamic import.
- Reduced SW precache 2.2 MB → 1.3 MB (ignore icon dirs, runtime image cache).
- Removed unused `player.helpers.decryptURL` duplicate.

## Code review notes
- `services.svelte.ts` has many `console.log` debug calls (P2P). Could be cleaned.
- `decryptURL` duplicated in player/source; removed from player.
- Geet.svelte uses forge for SHA-256 (search hash) — keep lazy? Currently static in Geet chunk (lazy route).
- No debounce on search input beyond 1s throttle; okay.

## Notification system (base server = RServe)
- RServe worker now supports multi-app push: subscriptions have an `app` column; `POST /api/push/subscribe` accepts `app`; `POST /api/push/send` (admin session, redicrafty only) dispatches to subscribers filtered by app.
- Svara subscribes to rserve push with `app: "svara"` (best-effort, only if permission already granted).
- RServe web nav bar has a send (dispatch) button visible only for redicrafty@gmail.com.

## UI unification plan (Svara)
- Modals/sheets: TrackActions, SelectPlaylist, Lyrics, full-screen track use different transitions. Unify into the existing `src/components/Sheet.svelte` (drag-to-dismiss, spring, Apple-style). TrackActions is the first candidate.
- Tailwind removal: step by step, component by component, replacing utility classes with plain CSS in `app.css` or component `<style>`. Start with Settings.svelte, then TrackActions, then Search. Keep visual output identical.
- Desktop: app is now constrained to a 420px centered column via `#app` max-width and `w-screen` -> `w-full` conversion.

## Reusable features from RServe (`reold-inc-services`)
RServe is a different app (AI-agent tasks, Google sign-in, push). Reusable for Svara:
- PWA version caching / SW cache busting: bump `workbox.cacheId` (e.g. `svara-v2`) on deploy to force update. AutoUpdate already enabled.
- Fetch retry + visibility delay for WebKit "Load failed" (optional).
- Push notifications: RServe has a Cloudflare Worker with VAPID push. Svara has no push server yet. For "new version" notices, SW autoUpdate is enough and needs no server. Push can reuse rserve's worker or a new one if wanted.
- Anonymous client error log: rserve has `GET /api/client-errors` (no msg/stack). Reuse the endpoint or the pattern.
- Redirect-mode Google sign-in if accounts are added later.

Decisions: apply NONE of the iOS fixes. No waitlist/admin, no cross-site auth cookie, no Google sign-in (no accounts in Svara).

## Reusable auth from reold-shared (`/home/reold/Documents/code/lts/reold-shared`)
- `DiscordSignin.svelte` + `auth.ts` exported from `src/lib/index.ts`.
- Backed by `https://auth.reold.workers.dev` (Discord OAuth via popup + redirect fallback).
- Provides `initAuth`, `processAuthFromUrl`, `startDiscordAuthPopup`, `logout`, `currentUser` store.
- Reusable if Svara ever needs accounts/login. Not wired in now.