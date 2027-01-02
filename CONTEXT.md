# Svara — Project Context

> Purpose: any model or human landing in this repo with zero chat context should
> know **what** this is, **when** it got this way, **where** everything lives,
> **how** to work on it safely, and **why** the key decisions were made.
> Last updated: 2026-12-21. Companion files: `AGENTS.md` (binding rules for
> coding agents), `README.md` (human/public overview).

## WHAT

Svara is an installable music-player PWA by Reold (Aadhi Krishna), live at
https://svara.reold.top/ . It is a YouTube-Music-style recreation built
from reverse-engineering measurements of the YTM Android app — **no Google
assets, icons, fonts or branding**; Svara name/logo, Material Symbols icons.

Current build: a **vanilla single-file HTML/CSS/JS app** (`index.html` at repo
root, ~731 KB, v28) plus root `sw.js`, `manifest.webmanifest`, `icons/svara.svg`.
No framework, no build step for the live bundle.

v28 (2026-12-21): desktop miniplayer thumbnail re-measure fix (stale
`dyMini` after centred-stack shifts; re-measure on track change, morph,
load, visualViewport, ResizeObserver — invented robustness fix, not REA)
and share deep links fixed to `https://svara.reold.top/`
(`SVARA_HOME`, was frozen svara-test). Service worker `svara-v28`.

### Features (all real, no fake catalog anywhere)

- Real JioSaavn catalogue/playback: Home (speed dial, Quick picks, New
  releases, Trending, Top playlists, Charts, Top searches, Browse), Search
  (songs/albums/artists/playlists), Library, artist/album/playlist/category
  pages. Empty states when there is no real data; gradient only as artwork
  placeholder. Chips/tiles render only after validation that real curated
  results exist.
- Player: staged mini→full drag sheet (owner-praised feel — do not regress),
  three inner-sheet stops (peek handle+source; half with full-bleed artwork,
  seek/transport visible, queue below; max compact row + Up next/Lyrics/Related
  tabs), hard-pull spring gate past half, bundled swipe carousel
  (artwork+title+artist+tint peek/return/commit), long-title marquee with
  end fades, single play/pause button on the miniplayer.
- Song/Video switcher: shown **only** when a strict YouTube matcher is
  confident (official-video/OMV evidence, artist/title/duration gates,
  version-token symmetry, runner-up margin, keyless Innertube via proxy).
  No confident match = switcher hidden entirely, never a wrong video.
  Video renders in the same square artwork frame, black bars, zero layout shift.
  Benchmarked 2026-12-20 on 100 stratified songs: initially precision 85.2%,
  recall 53.5%, coverage 55%; after failure-class fixes, cached re-benchmark
  precision 96.2%, recall 89.5%, coverage 80% (cache-only rerun, oEmbed
  assumed pass on misses — live numbers may shift slightly).
- YouTube video source (added 2026-12-20): Search source toggle
  All / JioSaavn / YouTube (JioSaavn default), keyless Innertube WEB_REMIX
  via proxy, ATV/OMV/UGC classification, badged rows, official IFrame embed
  in the square frame with Svara transport, mixed JioSaavn+YouTube queue,
  like/dislike/history keyed `ytm:<videoId>`, Download hidden for YouTube
  items, background playback pauses (embed limit, labelled honestly).
- Queue: chips (All/Discover/Familiar/Romance/Popular/Downloaded)
  **regenerate** the upcoming queue (YTM behaviour found by REA), they are not
  a view filter; current + played + manually queued items are preserved.
  Chips show **only on radio/autoplay-generated queues** (REA scope), never
  on playlist/album/library/history queues. Autoplay has its own switch row
  with the save-queue button beside the toggle.
  Grip reorder (two-bar grip), swipe-left delete (trash black <50%, red >50%).
- Desktop split player: real grid `minmax(0,1fr) clamp(360px,34vw,520px)`,
  Up next/Lyrics/Related tabs all visible, queue duration+grip always shown,
  verified geometry 1024–1920px widths. Mobile layout/drag unchanged.
- Search tap queues **only that song**; autoplay fills Up next from JioSaavn
  webradio/artist/album, language-filtered and title-deduped — never the
  same-title search list.
- Like|Dislike: outlined inactive, filled active, tri-state, one shared pill
  background (state shown by thumb fill only). Dislike is a local blacklist:
  disliking the playing song skips immediately with Undo; disliked ids are
  hard-skipped by next/prev/shuffle/repeat/autoplay/radio/mix generation;
  explicit tap still plays. Disliked-songs library playlist + setting.
- Lyrics: tab pane only (no fullscreen button — YTM REA), blurred-artwork
  backdrop, Apple-Music-style distance blur/opacity/scale, feathered white
  word wipe, dynamic dense-line scroll/emphasis. Source stack:
  LyricsDB → Unison → LRCLIB (Lyricsfile word sync / LRC / plain) →
  JioSaavn plain `lyrics.getLyrics`, with local cache and per-source credit.
  Benchmark: "Arukil Nee · K.J. Yesudas" finds 33 line-synced Malayalam lines.
- Persistence: config v2 envelope (`{app, version, rev, updatedAt, data}`)
  in OPFS `svara-config.json` + localStorage boot mirror, migration,
  export/import in Settings → Data. Downloads in OPFS with offline playback.
  History/liked/disliked/playlists/recent searches persisted. Cloud sync live 2026-12-24: automatic (pull on load, debounced push on persist) via sync.reold.top keyed by verified account email, Settings opt-out strict/device-local (off = zero sync requests). Library pull-to-refresh silently triggers the same sync (SVG arc indicator only, no text/toast; opted out = local re-render only). Arc draws/turns with pull progress; spin is WAAPI from the pull's end angle (a CSS keyframe with only a `to` state inherited the inline rotation and snapped every loop -- fixed v28.7). PTR is Material/YTM-style invented behaviour, not REA-extracted (YTM library is server-driven, PTR absent from clean-room specs). Speed-dial tap (owner 2026-12-24, SW v28.9): queue is only the tapped song (`data-queue="dial"`, same path as search tap), autoplay radio fills Up next -- the whole dial is never queued -- and the fullscreen player auto-opens. Sync hardening v28.8 (2026-12-24 audit): sync meta records the account email; signing in with a different email wipes local account data (LS + OPFS config, opt-out preserved) and reloads before any sync, and the sync layer refuses to run on identity mismatch -- first login keeps the pre-account library. Push uses a generation counter so a change made mid-PUT is never clobbered and re-arms the debounce. Adopt/unchanged pulls no longer push back (no KV write per load/PTR; 404 first-upload only when dirty or library non-empty). Persistent sync failure shows in Settings -> Data only.
- Playlists: create (Playlist + Mix only in the New sheet), rename, add/remove,
  swipe-delete, edit details/track list, save JioSaavn playlist/album.
  Auto playlists (Liked/History/Downloads/Disliked) are locked.
- Account/Settings/Notifications/Help as a modal stack; bell with real-events
  inbox; installed-PWA notification pre-dialog before the native prompt.
- Sleep timer: wall-clock deadline with redundant enforcement
  (interval/timeupdate/ended/visibility), pauses audio and video.
- Share: player/song-sheet Share gives a Svara deep link
  (`https://svara.reold.top/?song=<id>`); "Share JioSaavn link" gives
  the source link.
- PWA: root `sw.js` (precache shell, SWR artwork/API, offline fallback,
  Range slicing for downloaded audio, push handlers), update prompt that
  **never reloads mid-playback**, install education, safe-area/standalone
  handling, native zoom lock, iOS standalone top/bottom fixes.
- Artwork: JioSaavn URL size token, HQ capped at 500 (512/1000 return 404),
  srcset for cards/rows. Player tint from an exact reimplementation of YTM's
  colour extractor (HSB clustering, no saturation floor), crossfaded by opacity.

### Architecture

- Vanilla DOM, compositor-only animation (transform/opacity), native scroll
  for shelves/queue/lyrics, WAAPI/CSS for settle/marquee. No per-frame
  framework state on drag paths.
- JioSaavn origin `api.php` calls go through the owner's `svara-integrations`
  proxy. Summit/sumitkolhe's jiosaavn-api is documentation/source reference
  only — **never call his hosted API**.
- Stream URLs: DES-ECB decrypt of JioSaavn `encrypted_media_url`
  (key `38346591` is JioSaavn's known public media key, not a secret).
- YouTube matcher: keyless Innertube + YouTube search via the same proxy,
  oEmbed embeddability check, `youtube-nocookie` embed. No API keys in repo.

## WHEN

- **Old Svara (pre-2026-12-20):** Svelte 5 + TypeScript PWA, ~3 weeks of human
  labour, originally built after Spotify killed its free tier. QA'd and
  fix-queued via the owner's rserve log book; that queue was archived
  2026-12-20.
- **2026-12-20:** YTM 9.51.51 APK reverse-engineered (layouts, dimens,
  colours, dex logic) and Svara rebuilt as a YTM-style recreation in a preview
  Space (slug `svara-test`), then completed with real JioSaavn playback,
  lyrics stack, downloads, queue regeneration, dislike blacklist, config v2.
  Same day it went live at `/svara-test`, then replaced old Svara at `/svara`.
- **Archive branches:** `archive/pre-test-main-2026-12-20` (old Svelte source)
  and `archive/pre-test-gh-pages-2026-12-20` (old built site). Old source files
  also still sit alongside the bundle on `main`; nothing was deleted.
- **2026-12-20 evening:** owner decision — keep the `reold/svara-test` repo/site
  as-is, **stop deploying to svara-test**. Future pushes go only to
  `reold/svara` unless the owner reverses this.
- **Next week (queued):** benchmark extra sources (ListenBrainz, Deezer,
  iTunes Search, MusicBrainz/Cover Art Archive, Genius, Radio Browser, Audius,
  more lyrics aggregators) on Malayalam/Hindi/global seeds, implement winners
  only. ReccoBeats recommendations already tested and rejected (language-blind);
  Last.fm reading/new keys are Pro-gated.
- **Done 2026-12-24:** Reold account + cloud sync. Single auth source
  `auth.reold.top` (Google + Discord, email-canonical identity, `.reold.top`
  session cookie); Svara/Melana gated behind it. Svara syncs per verified
  email via `sync.reold.top` (see Persistence).

## WHERE

- Live: https://svara.reold.top/ (GitHub Pages, branch `gh-pages` root).
  Same bundle also on `main` root. Deploy = push `index.html` + `sw.js`
  (bumped cache version) to both branches; verify live size/title/sw version.
- Repo: `reold/svara`. Preview Space slug: `svara-test` (internal builder;
  export is a single HTML file that gets root-adapted for Pages:
  manifest data-URI → `manifest.webmanifest`, embedded SW fallback version
  bumped, "Svara Test" rebranded to "Svara", share home `/svara/`).
- `reold/svara-test`: former test deploy target, kept as-is, no longer updated.
- Proxy: `svara-integrations` (owner's Vercel proxy) for JioSaavn `api.php`,
  Innertube and YouTube search. Lyrics: LyricsDB, Unison, LRCLIB direct.
- Storage: OPFS (config + downloads), localStorage (boot mirror, caches,
  liked/disliked ids, matcher/lyrics caches). `/svara` and `/svara-test`
  storage are separate.
- Owner's log book: rserve (tasks/notes shared across his models). Research
  reports and REA specs live with the owner's agent workspace, not this repo.

## HOW

See `AGENTS.md` for the binding rules. Short version: preview first, batch
deploy only on owner say-so, flag fake/no-op UI before building it, research
checkable facts instead of asking, audit for missing pieces before claiming
complete, preserve the praised sheet/drag/lyrics/matcher behaviours, bump the
SW cache on every deploy and verify live (200, byte size, title, sw version,
manifest + icon 200, no `AIza` strings).

## WHY (key decisions)

- **Vanilla single-file, no Svelte/framework:** owner chose ultimate fastest
  runtime. Compositor/native-scroll motion is the 60fps path; framework
  runtime adds nothing on drag paths and risks the sheet feel. Split modules
  later only for maintainability if the owner asks.
- **Strict video matcher, hidden switcher:** a wrong video is worse than no
  video. Confidence gates + runner-up margin; hide rather than disable/toast.
- **Queue chips regenerate:** REA proved YTM chips generate a new queue;
  a view filter left Next playing the old list — that was a bug, fixed.
- **Dislike = local blacklist:** YTM's is a soft server penalty; Svara has no
  recommendation server, so honest local hard-skip + Undo instead of a fake
  "we'll show less like this" toast.
- **Lyrics multi-source stack:** no single free source beats LRCLIB for
  Malayalam word sync; LyricsDB/Unison fill gaps, JioSaavn plain is the
  exact-id fallback. Cache + attribution per source.
- **Config file foundation before cloud:** versioned JSON in OPFS +
  localStorage mirror now, so a future cloud account just syncs the same file.
- **No fake anything:** fake shelves/playlists/counts/comments were removed
  on sight during the rebuild. If a control cannot do something real, say so
  first and do not ship it as decoration.

## Known limits (honest list)

- Push notifications: permission flow + SW handlers + subscription through
  the shared Reold notification service (rserve worker, app tag "svara"),
  so owner announcements reach installed apps; on-device alerts and the
  inbox stay local. Turning Notifications off unsubscribes the device.
- Playlist visibility (Public/Unlisted/Private) is a local label only; no
  server sharing. Playlist comment icon actually shares.
- Colour extractor: exact algorithm, but input artwork differs from YTM's
  (e.g. Gehra Hua renders muted grey, YTM shows teal from a different bitmap).
- Server-driven YTM internals (queue ranking, home composition, lyrics
  internals) are not in the APK; Svara choices there are informed, not extracted.
- iOS PWA limits remain: no programmatic install, no background sync/fetch,
  JS/rAF capped at 60Hz on ProMotion, standalone background audio not guaranteed.

- SEO/identity: both original google-site-verification tags, canonical
  https://svara.reold.top, preserved title/description/OG banner,
  JSON-LD WebApplication, robots.txt + sitemap.xml at /svara/ root.

## Auth gate (2026-12-24)
Svara is gated behind Reold Google sign-in: overlay injected right after `<body>` in index.html checks `https://auth.reold.top/me` with the shared `.reold.top` session cookie; app subtree hidden until authed, button redirects to `auth.reold.top/google?return=...`. 30-day localStorage hint (`svara-auth-ok`) covers offline/network blips, 401 always gates. SW `svara-v28.2`. Client-side gate only — catalogue/playback APIs are not auth-enforced. Apply gate edits to both main and gh-pages index.html/sw.js.

- 2026-12-24 wording/platform audit (SW svara-v28.10): Svara is not a
  preview/guest app — Settings/Help/Account copy no longer says preview
  build, guest mode or no account; account fallback is "Your account /
  Reold account", playlist owner fallback "You". Canonical/OG/JSON-LD,
  noscript link and share deep links point at https://svara.reold.top/
  (storage keys `svara-test:*` unchanged). Keyboard-shortcut rows in
  Settings and Help render only on fine-pointer / wider viewports
  (hidden on touch/mobile). "Push notifications" renamed to
  "Notifications" (local only, no push server); OPFS jargon removed
  from user-visible storage/export copy.
- 2026-12-24 push subscribe port (SW svara-v28.11): vanilla Svara regained
  the old Svelte app's announcement subscription — permission granted (or
  already granted with Notifications on at launch) subscribes via
  pushManager with the VAPID public key from rserve /api/health and POSTs
  /api/push/subscribe {app:"svara"}; Settings toggle off POSTs
  /api/push/unsubscribe and unsubscribes locally. Stale-key subscriptions
  are dropped and recreated. User copy stays human-level (no server/VAPID
  wording in UI).

- 2026-12-24 back-navigation + human-copy audit (SW svara-v28.12):
  history is now one snapshot entry per destination
  `{view, playlist/artist/category, modal:[...], layers:[...]}` where
  layers = player < queue/lyrics pane (half/max) < options/create/
  new-playlist/notification sheets and dialogs. Back (browser, Android,
  iOS edge-swipe, in-app back, Escape) closes the topmost layer first,
  then the top Account/Settings/Help/Notifications page, then navigates;
  Forward reopens exactly what Back closed (submitted forms are marked
  dead and skipped). Root causes fixed: player/sheets/dialogs had no
  history entries (Back navigated underneath or exited), popstate popped
  a mirror stack on every event (Forward corrupted), and showView pushed
  inside the view-transition callback (Back re-pushed the destination:
  duplicate traps, Forward truncated). UI layer closes pop their entry
  with microtask coalescing so close-then-navigate (sheet pick -> artist,
  save -> playlist) is one step landing on the screen underneath.
  Async category/playlist/album/artist opens abort if the user moved on
  while loading. Sheet content swaps (song options -> Save to playlist,
  New -> Mix) are one destination; Back closes the sheet. Verified with
  a Node harness extracting the nav code (65 back/forward sequence
  assertions); real-device Android/iOS gesture feel still needs owner
  testing. Same deploy: all user-facing strings audited to human level
  (owner rule in AGENTS.md) -- no push-server/OPFS/config/JSON/CORS/
  rate-limit/sync-mechanics copy in UI; Export/Import config became
  Export/Import library, Cloud sync became Sync to account.
- 2026-12-24 sign-out clarity (SW svara-v28.13): Account "Sign out" row no
  longer uses a cross icon — proper logout icon + label, separated row.
  Icon-only audit: library clear-filters chip now labeled "Clear";
  remove-track keeps cross with title/aria-label (standard dismiss).
- 2026-12-24 fake visibility removed (SW svara-v28.14): Public/Unlisted/
  Private playlist option was label-only (playlists are not shared with
  anyone; share = track-list text). Removed from create dialog, playlist
  details and meta lines; data field stays "Private" for sync compat.
- 2026-12-24 tap-to-audio latency (SW svara-v28.15): progressive start
  was intact (src+play immediately, range, moov up front); regressions
  were quality ignored (always 320) and history/persist/measure/tint/
  lyrics/tab-render before play(). Now audio first, heavy work deferred
  a task; pointerdown pre-warms tapped stream and next queue track via
  spare media element (CDN has no CORS for fetch prefetch; skipped on
  save-data/2g); preconnect aac/c.saavncdn.com.
- 2026-12-24 lyrics type Option 3 Anek (SW svara-v28.16): Anek
  Latin/Malayalam/Devanagari + Noto Sans Arabic self-hosted subset
  WOFF2 weight 600 in fonts/ (OFL.txt), unicode-range lazy per
  script; Korean/CJK system. Per-line lang detection (lyricLang)
  drives script rules: letter-spacing 0 + taller leading for
  Indic/Arabic, -.01em Latin, dir=rtl for ar/he. Apple distance
  blur/opacity/scale keeper untouched.
- 2026-12-24 toast width (SW svara-v28.17): left:50% shrink-to-fit
  capped toast at half the viewport, wrapping long messages to 3
  lines. width:max-content + max-width min(100vw-32px,560px),
  Undo inline.
- 2026-12-24 full fake/no-op audit (SW svara-v28.18): every button/
  toggle/menu/setting traced to a real handler+effect (199 button
  templates + data-* delegation). Fixed: artist single "Music" tab was
  a dead button (now label), Help>Feedback had no channel (now real
  share/clipboard), playlist/category share used a comment icon,
  edit-tracklist grip had no keyboard reorder, library sort/grid and
  shuffle/repeat were session-only (now persisted in settings), row
  sub trailing "·" with no play count. Swipe-switch thumbnail
  vanishing: artwork now decode-then-swap (old cover stays until new
  ready, letter on failure), measurePlayer subtracts --swipe so a
  mid-swipe measure cannot poison artGeom, commit resets swipe before
  setTrack. Update banner was NOT dropped in the vanilla rebuild
  (waiting SW + Reload/Later, playback never interrupted); hardened
  with hourly/focus update checks and per-worker Later dismissal.
- 2026-12-24 comments tab (SW svara-v28.19): fourth player tab beside
  Up next/Lyrics/Related (placement invented; REA specs have no
  comments surface). Read-only YouTube comments via keyless Innertube
  youtubei/v1/next through the svara-integrations proxy, same
  transport as YTM search: {videoId} for the comments continuation,
  then {continuation} pages of commentEntityPayload. Video id from
  the confident Song/Video match (art-track id preferred) or the YTM
  item's own id; no confident match = honest "aren't available"
  state, never a guessed video. Top/Newest sort chips from the
  response's own sort tokens, scroll + Load more pagination, count
  header, avatar/author/time/likes/replies as text (no fake
  like/reply buttons). Verified live against a known-comments video:
  20/page, count, pagination, newest sort all real.
- 2026-12-24 YouTube progressive audio (SW svara-v28.20): feasibility
  verified live -- keyless Innertube /player as VISIONOS (ANDROID_VR
  fallback) returns plain googlevideo itag 140/251 URLs, no cipher or
  PoToken; only JSON via svara-integrations proxy, browser streams
  audio.src direct (no CORS needed for media). URLs fetched from a
  different IP than the proxy returned 206 ranges (not IP-bound in
  practice); expiry hours, so memory cache only. Integrated as
  Settings > Audio source (Svara default / YouTube opt-in, confident
  match only, automatic fallback) plus one last-resort YouTube
  attempt when every Svara quality errors. Downloads unchanged.
- 2026-12-24 comments placement YTM-exact (SW svara-v28.21): player
  tabs are Up next / Comments / Lyrics only -- Related tab removed
  (render branch, fetchRelated, retry handler all deleted). Comments
  chip (chat icon + label + real count once known) sits in the action
  carousel after Like/Dislike, before Lyrics, matching YTM. Tapping
  chip or tab raises the pane full (animateS(2)) with the player
  condensed to the compact row on top; drag down/handle returns to
  full player -- same sheet as queue/lyrics, as in YTM's redesigned
  comments panel. REA specs still have no comments surface; this
  follows YTM's shipped behaviour, not extracted constants.


## 2026-12-24 v28.22 — comments icon/perf, screen-off Song switch, YT Song/Video
- Comments chip icon: hand-drawn path was broken; replaced with Material chat_bubble_outline.
- Comments scroll: content-visibility:auto per comment, 72px async-decoded avatars, append-only pagination (no full innerHTML rebuild/avatar re-decode per page), rAF-throttled near-bottom check.
- YTM-origin items always get Song/Video toggle: Song = same videoId's progressive audio stream (itag 251/140 via existing ytAudioUrl), no JioSaavn track swap. Explicit YT tap defaults Video; queue advance respects last Song/Video choice.
- While Video plays, the audio stream is preloaded parked in the audio element at the video position (periodic re-sync). Screen off/background/pagehide/miniplayer collapse switches to Song zero-gap (seek+play, position preserved) instead of pausing the embed.

## 2026-12-24 v28.23 — urgent playback fix
- Owner report: "couldn't play for everything" after v28.22. Backend
  verified live (JioSaavn search + decrypted CDN 206 all qualities,
  Innertube /player VISIONOS audio + googlevideo 206), so client bug:
  explicit YTM tap set videoWanted=true globally and it leaked into
  every later track; resolveCommentsVideoId (comments + YouTube-audio
  source) called prefetchVideoMatch which entered Video mode, after
  which audio load was gated off (!videoMode) -- embed or nothing.
- Fix: explicit non-YTM tap resets videoWanted; prefetchVideoMatch
  suppressEnter for comments/audio resolve; YouTube-audio failure
  fallback ignores videoMode gate; iOS prefers AAC itag 140 over
  opus 251 (canPlayType lies on iOS); YTM Song audio failure falls
  back to JioSaavn match, then embed, before any toast; missing
  node-forge reloads once and retries stream decrypt.

## 2026-12-25 v28.24 — sign out icon
- Owner photo: account-menu Sign out icon looked wrong/mirrored. Root cause: hand-assembled logout path (arrow offset above centre, stray vertical bar at right). Replaced with official Material Symbols logout path (door frame left, arrow exiting right, centred). SW bumped to svara-v28.24.

## 2027-01-02 v28.25 — account data export/delete
- Settings > Your data gains Export my data (GET sync.reold.top/svara/export, JSON download) and Delete cloud data (confirm sheet, DELETE /svara). Account data never expires; deletion is user-initiated only. Delete keeps the device copy and turns sync off on that device so nothing re-uploads; sync opt-out alone deletes nothing. SW bumped to svara-v28.25.
