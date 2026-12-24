# AGENTS.md — instructions for coding agents working on Svara

> Purpose: the convention file coding agents look for — binding working rules.
> Project context (what/when/where/how/why): `CONTEXT.md`.
> Human/public overview: `README.md`.

Read `CONTEXT.md` first. Owner: Aadhi Krishna (Reold).
Live: https://svara.reold.top/

## Runtime decision (do not relitigate)

- **Vanilla single-file HTML/CSS/JS is the chosen runtime** — ultimate fastest,
  zero framework. Do **not** port to Svelte/React/any framework, and do not add
  a build step for the live bundle, unless the owner explicitly reverses this.
- Animation: compositor transform/opacity, native scroll, WAAPI/CSS settle.
  No layout/paint animation, no per-frame state writes on drag paths, selective
  `will-change` only during gestures. WASM/canvas UI was researched and rejected.

## Preserve list (regressions here are bugs, not improvements)

- Sheet pull/drag feel (owner-praised), three inner-sheet stops, half spring
  gate, song/create sheet close paths (drag/scrim/Escape/handle), no NaN springs,
  pointer capture only once a drag actually starts.
- Apple lyrics distance blur/opacity/scale, feathered word wipe, dynamic
  dense-line scroll. Do not remove/tamper with the blur/sizing effects.
- Strict YouTube matcher: switcher hidden unless confident, square video frame,
  keyless Innertube. Never ship a wrong-video guess. Benchmark 2026-12-20:
  precision 85.2%, recall 53.5% (100 songs) — improve precision first.
- YouTube search source: All/JioSaavn/YouTube toggle, JioSaavn default,
  official embed only (no audio extraction), Download hidden for YouTube
  items, background pause labelled honestly.
- Autoplay/repeat semantics (no wrap at last track when repeat off), search tap
  queues single song, radio autoplay language-filtered/deduped.
- Queue chips regenerate the upcoming queue and show only on radio/autoplay
  queues (REA scope); Autoplay own row with save-queue beside toggle; grip reorder;
  swipe-delete red over 50%.
- Like|Dislike outlined→filled tri-state, shared pill background (state by
  thumb fill only), dislike blacklist hard-skip + Undo.
- Desktop split grid `minmax(0,1fr) clamp(360px,34vw,520px)`, all pane
  tabs visible, no horizontal clipping 1024–1920px.
- Single play/pause miniplayer button, instant optimistic play/pause,
  first-open miniplayer geometry.
- Material Symbols icons, real Svara SVG logo, HQ artwork (size token cap 500),
  exact YTM colour extractor, queue tint under black scrim.
- PWA root `sw.js`, update prompt never reloads mid-playback, zoom lock,
  iOS standalone top/bottom fixes, card alignment/gutters, Library multi-chip
  filters, New sheet = Playlist + Mix only, modal Account/Settings stack,
  config v2 OPFS + localStorage mirror, Svara/JioSaavn share split,
  sleep-timer redundant enforcement.

## Honesty rules

- **Flag fake/no-op UI first.** If a button/control cannot do something real,
  tell the owner before building it. No fake catalog, playlists, counts,
  comments, or decorative toggles. Known semi-fake items are listed in
  `CONTEXT.md`; do not add more silently.
- **User-facing copy is human-level, high-level only** (owner rule
  2026-12-24). Never expose developer/implementation info in UI strings:
  no "no push server", OPFS, storage/config internals, JSON, CORS, HTTP
  codes, rate-limiting, sync mechanics, preview/guest architecture, or
  version/rev internals. Say what it means for the person ("Downloads
  aren't available in this browser", "Export library"). Implementation
  honesty belongs in `CONTEXT.md` and code comments, not UI copy.
  Source-brand attribution (JioSaavn/YouTube labels, lyrics credits) is
  fine; architecture explanations are not.
- **Back closes the topmost layer first** (2026-12-24): every destination
  is a history entry carrying a full snapshot (view + modal stack +
  layer stack: player < queue/lyrics pane < sheets/dialogs). Browser/
  Android back, iOS edge-swipe, in-app back buttons and Escape all pop
  one entry; Forward reopens what Back closed. New layers/views must go
  through `navLayerOpened`/`navLayerClosed`/`showView` -- never push
  history ad hoc, and never push inside a view-transition callback.
- Research checkable facts (docs, source, live APIs) instead of asking the
  owner questions the web can answer. Read a named tool's own docs before
  answering about it.
- Audit for missing pieces before claiming anything complete. Headlines first;
  detail in files/tasks, not 120-item chat dumps.
- Prompts/output the owner may paste immediately must be right first time:
  verified facts only, no guesswork about unseen backends.

## Data rules

- JioSaavn origin `api.php` via the owner's `svara-integrations` proxy only.
  Summit/sumitkolhe is docs/source reference — never his hosted API.
- Lyrics stack order: LyricsDB → Unison → LRCLIB → JioSaavn plain, with cache
  and attribution. Benchmark track: "Arukil Nee · K.J. Yesudas".
- Never commit secrets or API keys. Innertube access is keyless. The DES key
  `38346591` is JioSaavn's known public media key, not a secret. Grep for
  `AIza` before every deploy; it must return zero.

## Deploy workflow

1. Preview first; show the owner. **Batch deploy only on owner say-so**
   ("push" / "deploy"). Hold when he says hold.
2. Deploy target is **`reold/svara` only** — `main` root and `gh-pages` root.
   `reold/svara-test` is kept as-is; deployments there stopped 2026-12-20.
3. Root-adapt the export: manifest data-URI → `manifest.webmanifest`,
   embedded SW fallback + root `sw.js` cache version bumped together,
   "Svara Test" → "Svara" (zero occurrences in live copy), share home `/svara/`.
   Keep localStorage/config keys unchanged for storage continuity.
4. Never push `.github/workflows/*` — the GitHub App lacks workflows
   permission and the whole push fails. Pages branch deploy needs no workflow.
5. Verify live after Pages propagates: index 200 + byte size, `<title>Svara</title>`,
   sw version string, `manifest.webmanifest` 200, `icons/svara.svg` 200,
   zero `AIza`, and the specific fix present in live HTML.
6. Status reports to the owner include live-checked util % — never repeated
   from memory. Short for status, full sentences for substance.

## Repo layout notes

- `main` root: live bundle (`index.html`, `sw.js`, `manifest.webmanifest`,
  `icons/`) alongside old Svelte source files. `gh-pages` root: live site.
- Archive branches `archive/pre-test-main-2026-12-20` and
  `archive/pre-test-gh-pages-2026-12-20` hold the pre-rebuild app. Do not
  delete or rewrite them. No history rewrites/force-pushes without owner order.
- `CONTEXT.md` / `AGENTS.md` / `README.md` live on `main` only; keep them
  updated when architecture, deploy policy or known limits change.
