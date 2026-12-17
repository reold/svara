<script lang="ts">
  import { onMount } from "svelte";
  import { config, useLibrary } from "../../storage.svelte";
  import { JioSaavnSource } from "../../source.svelte";
  import { dataFetch, PROXY_URL } from "../../services.svelte";
  import { usePlayer, type TrackT } from "../../player.svelte";
  import { TabEnum, ViewInfo } from "../../store.svelte";
  import { showToast } from "../../lib/toast.svelte";
  import Track from "../../lib/Track.svelte";
  import Sheet from "../../components/Sheet.svelte";
  import {
    DotsHorizontalOutline,
    ShareNodesSolid,
    DownloadSolid,
    FileCopySolid,
    RectangleListSolid,
    ShapesSolid,
  } from "flowbite-svelte-icons";

  type PlaylistT = {
    id: string;
    title: string;
    description: string;
    tracks: TrackT[];
  };

  let library = $state({
    jiosaavn: { show: true },
    carter: {
      show: true,
      playlists: [] as PlaylistT[],
    },
  });
  let sessionToken = $config.connections.jiosaavn.data.token;

  let menuOpen = $state(false);
  let selectedId = $state<string | null>(null);
  let parallax = $state(0);

  let selectedPlaylist = $derived(
    library.carter.playlists.find((p) => p.id === selectedId) ?? null,
  );

  let addOpen = $state(false);
  let addQuery = $state("");
  let addLoading = $state(false);
  let addResults = $state<any[]>([]);
  let addTimer: ReturnType<typeof setTimeout> | null = null;

  onMount(async () => {
    if (!$config.connections.jiosaavn.active) {
      library.jiosaavn.show = false;
    } else {
      await dataFetch(
        `${PROXY_URL}${encodeURIComponent("https://stats.jiosaavn.com/stats.php?ctx=iphoneapp")}`,
        JSON.stringify({
          headers: {
            Cookie: `ssid=did_v1_79D9162F-4F77-4B42-8D86-5EC214467860.1741341828.673173; _pl=iphoneapp-; I=REDACTED;`,
            "User-Agent": "Saavn/9.16.1 (iPhone; iOS 18.4; Scale/3.00)",
          },
        }),
      );

      const data = await JioSaavnSource.helpers.fetchLibrary(sessionToken);
    }
  });

  $effect(() => {
    $config;
    library.carter.playlists = useLibrary.playlist.getAll();
  });

  const openPlaylist = (id: string) => {
    parallax = 0;
    plSwipe.open = null;
    selectedId = id;
  };

  const closePlaylist = () => {
    plSwipe.open = null;
    selectedId = null;
    parallax = 0;
  };

  const playTracks = (tracks: TrackT[], shuffle: boolean) => {
    if (tracks.length === 0) return;
    let list = [...tracks];
    if (shuffle) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    list.forEach((track, ti) => {
      if (ti === 0) {
        usePlayer.playback.play(track.meta, track.url);
      } else {
        usePlayer.playback.appendQueue(track.meta, track.url);
      }
    });
  };

  const playPlaylist = (playlist: PlaylistT, shuffle: boolean) => {
    playTracks(playlist.tracks, shuffle);
    showToast(
      `${shuffle ? "Shuffling" : "Playing"} <i>${playlist.title}</i>`,
      1500,
      shuffle ? "shuffle" : "play",
    );
  };

  const removeTrack = (playlistId: string, track: TrackT) => {
    useLibrary.playlist.remove(playlistId, track.meta.id);
    showToast(`Removed <i>${track.meta.title}</i>`, 1500, "check");
  };

  const moveTrack = (playlist: PlaylistT, from: number, to: number) => {
    useLibrary.playlist.move(playlist.id, from, to);
  };

  const queueTrack = async (track: TrackT) => {
    await usePlayer.playback.appendQueue(track.meta, track.url);
    showToast(`Added to queue: <i>${track.meta.title}</i>`, 1500, "check");
  };

  const SWIPE_W = 92;
  let plSwipe = $state({
    open: null as string | null,
    dragId: null as string | null,
    x: 0,
    full: false,
  });
  let plSuppressClick = false;
  let plPtr: {
    pointerId: number;
    key: string;
    track: TrackT;
    startX: number;
    startY: number;
    baseX: number;
    lastX: number;
    lastT: number;
    velocity: number;
    axis: "none" | "x" | "y";
    width: number;
    wasOpen: boolean;
  } | null = null;

  function plMove(e: PointerEvent) {
    const p = plPtr;
    if (!p || e.pointerId !== p.pointerId) return;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    if (p.axis === "none") {
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      if (ax < 6 && ay < 6) return;
      if (ay > ax) {
        p.axis = "y";
        return;
      }
      if (dx > 0 && !p.wasOpen) {
        p.axis = "y";
        return;
      }
      p.axis = "x";
      plSwipe.dragId = p.key;
      plSwipe.x = p.baseX;
      plSwipe.full = false;
    }
    if (p.axis !== "x") return;
    if (e.cancelable) e.preventDefault();
    const now = performance.now();
    const dt = now - p.lastT;
    if (dt > 0) p.velocity = (e.clientX - p.lastX) / dt;
    p.lastX = e.clientX;
    p.lastT = now;
    let raw = p.baseX + dx;
    if (raw > 0) raw = Math.min(raw * 0.15, 16);
    const maxLeft = -p.width * 0.7;
    if (raw < maxLeft) raw = maxLeft + (raw - maxLeft) * 0.18;
    plSwipe.x = raw;
    plSwipe.full = raw <= -p.width * 0.58;
  }

  function plFinish(e: PointerEvent, cancelled: boolean) {
    const p = plPtr;
    if (!p || e.pointerId !== p.pointerId) return;
    window.removeEventListener("pointermove", plMove);
    window.removeEventListener("pointerup", plUp);
    window.removeEventListener("pointercancel", plCancel);
    plPtr = null;
    plSwipe.dragId = null;
    if (p.axis !== "x") {
      plSwipe.full = false;
      return;
    }
    const wasFull = plSwipe.full;
    const x = plSwipe.x;
    const v = p.velocity;
    plSwipe.full = false;
    plSuppressClick = true;
    setTimeout(() => {
      plSuppressClick = false;
    }, 90);
    if (cancelled) {
      plSwipe.open = p.wasOpen ? p.key : null;
      return;
    }
    if (wasFull) {
      plSwipe.open = null;
      queueTrack(p.track);
      return;
    }
    const shouldOpen = v < -0.35 || (v <= 0.35 && x < -SWIPE_W * 0.5);
    plSwipe.open = shouldOpen ? p.key : null;
  }

  function plUp(e: PointerEvent) {
    plFinish(e, false);
  }

  function plCancel(e: PointerEvent) {
    plFinish(e, true);
  }

  function plDown(e: PointerEvent, track: TrackT, key: string) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (plPtr) return;
    if (plSwipe.open && plSwipe.open !== key) plSwipe.open = null;
    const wrap = e.currentTarget as HTMLElement;
    const wasOpen = plSwipe.open === key;
    plPtr = {
      pointerId: e.pointerId,
      key,
      track,
      startX: e.clientX,
      startY: e.clientY,
      baseX: wasOpen ? -SWIPE_W : 0,
      lastX: e.clientX,
      lastT: performance.now(),
      velocity: 0,
      axis: "none",
      width: wrap.getBoundingClientRect().width,
      wasOpen,
    };
    try { wrap.setPointerCapture(e.pointerId); } catch {}
    window.addEventListener("pointermove", plMove, { passive: false });
    window.addEventListener("pointerup", plUp);
    window.addEventListener("pointercancel", plCancel);
  }

  const handleAddQuery = () => {
    const query = addQuery.trim();
    if (query.length < 2) {
      addResults = [];
      return;
    }
    if (addTimer) clearTimeout(addTimer);
    addTimer = setTimeout(async () => {
      addLoading = true;
      try {
        const data = await JioSaavnSource.query(query, { kind: "track" });
        addResults = (data?.results || []).slice(0, 15);
      } catch {
        addResults = [];
      }
      addLoading = false;
    }, 450);
  };

  const addTrackToPlaylist = async (track: any, playlistId: string) => {
    const playlist = library.carter.playlists.find((p) => p.id === playlistId);
    if (!playlist) return;
    if (playlist.tracks.some((t) => t.meta.id === track.id)) {
      showToast("Already in this playlist.");
      return;
    }
    const asTrack = await JioSaavnSource.helpers.toTrackT(track);
    if (!asTrack) {
      showToast("Could not load this track.");
      return;
    }
    useLibrary.playlist.add(playlistId, asTrack);
    showToast(`Added to <i>${playlist.title}</i>`, 1500, "check");
  };
</script>

<div class="library" style="display: {$ViewInfo.tab == TabEnum.library ? 'block' : 'none'};">
  {#if selectedPlaylist}
    <div class="pl-detail" onscroll={(e) => (parallax = e.currentTarget.scrollTop)}>
      <div class="pl-splash">
        {#if selectedPlaylist.tracks.find((t) => t?.meta?.img)}
          <img
            src={selectedPlaylist.tracks.find((t) => t?.meta?.img)?.meta.img}
            alt=""
            class="pl-splash-img"
            style="transform: translate3d(0, {parallax * 0.35}px, 0) scale(1.08);"
          />
        {:else}
          <div class="pl-splash-fallback">
            <ShapesSolid class="pl-splash-icon" />
          </div>
        {/if}
        <div class="pl-splash-shade"></div>
        <button class="pl-back" aria-label="back to playlists" onclick={closePlaylist}>
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
          </svg>
        </button>
        <div class="pl-splash-info">
          <h1 class="pl-splash-title">{selectedPlaylist.title}</h1>
          <p class="pl-splash-meta">
            {selectedPlaylist.tracks.length} track{selectedPlaylist.tracks.length === 1 ? "" : "s"}
          </p>
        </div>
        <button
          class="pl-play-fab"
          aria-label="play playlist"
          title="Play"
          disabled={selectedPlaylist.tracks.length === 0}
          onclick={() => playPlaylist(selectedPlaylist, false)}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5.5v13l11-6.5-11-6.5Z" />
          </svg>
        </button>
      </div>

      {#if selectedPlaylist.tracks.length === 0}
        <div class="pl-empty">
          <p>No songs here yet.</p>
          <p class="pl-empty-sub">Tap Add songs to search and add tracks.</p>
        </div>
      {:else}
        <ul class="pl-tracks">
          {#each selectedPlaylist.tracks as track, i (track.meta.id + "-" + i)}
            {@const key = track.meta.id + "-" + i}
            <li
              class="pl-swipe-wrap"
              onpointerdown={(e) => plDown(e, track, key)}
            >
              <div
                class="pl-swipe-layer {plSwipe.open === key || plSwipe.dragId === key ? 'active' : ''} {plSwipe.dragId === key && plSwipe.full ? 'armed' : ''}"
              >
                <button
                  class="pl-swipe-btn"
                  aria-label="add to queue"
                  aria-hidden={plSwipe.open !== key}
                  tabindex={plSwipe.open === key ? 0 : -1}
                  onclick={() => {
                    if (plSuppressClick) return;
                    queueTrack(track);
                    plSwipe.open = null;
                  }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="pl-swipe-icon">
                    <path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25ZM12.75 9a.75.75 0 0 0-1.5 0v2.25H9a.75.75 0 0 0 0 1.5h2.25V15a.75.75 0 0 0 1.5 0v-2.25H15a.75.75 0 0 0 0-1.5h-2.25V9Z" clip-rule="evenodd" />
                  </svg>
                  <span>Queue</span>
                </button>
              </div>
              <div
                class="pl-track {plSwipe.dragId === key ? 'dragging' : ''}"
                style={plSwipe.dragId === key
                  ? `transform: translate3d(${plSwipe.x}px, 0, 0)`
                  : plSwipe.open === key
                    ? "transform: translate3d(-92px, 0, 0)"
                    : ""}
              >
                <span class="pl-track-index">{i + 1}</span>
                {#if track.meta.img}
                  <img src={track.meta.img} alt="" class="pl-track-cover" loading="lazy" />
                {/if}
                <div class="pl-track-info">
                  <p class="pl-track-title">{@html track.meta.title}</p>
                  <p class="pl-track-artist">{@html track.meta.artist}{track.meta.album ? ` · ${track.meta.album}` : ""}</p>
                </div>
                <div class="pl-track-actions">
                  <button
                    class="pl-mini-btn"
                    aria-label="move up"
                    disabled={i === 0}
                    onclick={() => { if (!plSuppressClick) moveTrack(selectedPlaylist, i, i - 1); }}
                  >↑</button>
                  <button
                    class="pl-mini-btn"
                    aria-label="move down"
                    disabled={i === selectedPlaylist.tracks.length - 1}
                    onclick={() => { if (!plSuppressClick) moveTrack(selectedPlaylist, i, i + 1); }}
                  >↓</button>
                  <button
                    class="pl-mini-btn remove"
                    aria-label="remove track"
                    onclick={() => { if (!plSuppressClick) removeTrack(selectedPlaylist.id, track); }}
                  >×</button>
                </div>
              </div>
            </li>
          {/each}
        </ul>
      {/if}

      <div class="pl-dock {usePlayer.info.init ? 'raised' : ''}">
        <div class="pl-dock-panel">
          <button
            class="pl-dock-btn"
            aria-label="shuffle playlist"
            title="Shuffle"
            disabled={selectedPlaylist.tracks.length === 0}
            onclick={() => playPlaylist(selectedPlaylist, true)}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
              <path stroke-linecap="round" stroke-linejoin="round" d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22m-4-4 4 4-4 4M2 6h1.9c1.5 0 2.9.9 3.6 2.2M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8M18 14l4 4-4 4" />
            </svg>
          </button>
          <button
            class="pl-dock-btn"
            aria-label="add songs"
            title="Add songs"
            onclick={() => { addQuery = ""; addResults = []; addOpen = true; }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  {:else}
    <div class="library-inner">
      <div class="header-row">
        <p class="title">
          <span class="title-row">
            <RectangleListSolid class="title-icon" />
            <span class="font-bold">Playlists</span>
          </span>
        </p>


      </div>

      <ul class="playlist-list">
        {#each library.carter.playlists as playlist}
          <Track
            track={{
              title: playlist.title,
              image: playlist.tracks.find((t) => t?.meta?.img)?.meta?.img,
              subtitle:
                playlist.tracks.length == 0
                  ? `empty playlist`
                  : `${playlist.tracks.length} track${playlist.tracks.length > 1 ? "s" : ""}`,
            }}
            onPlay={() => openPlaylist(playlist.id)}
            onMoreActions={() => openPlaylist(playlist.id)}
          />
        {/each}
      </ul>
    </div>
  {/if}

  <Sheet bind:visible={addOpen} id="add-songs">
    {#snippet title()}
      <span class="add-title">Add songs</span>
    {/snippet}
    {#snippet body()}
      <div class="add-body">
        <input
          type="text"
          class="add-input"
          placeholder="search songs to add"
          bind:value={addQuery}
          oninput={handleAddQuery}
          autocomplete="off"
          spellcheck="false"
        />
        <ul class="add-list">
          {#if addLoading}
            <li class="add-empty">Searching…</li>
          {:else if addResults.length === 0}
            <li class="add-empty">Type a song name to find tracks.</li>
          {:else}
            {#each addResults as track (track.id)}
              {@const exists = selectedPlaylist?.tracks.some((t) => t.meta.id === track.id)}
              <li class="add-row">
                {#if track.image}
                  <img src={track.image} alt="" class="add-cover" loading="lazy" />
                {/if}
                <div class="add-info">
                  <p class="add-name">{@html track.title}</p>
                  <p class="add-artist">{@html track.subtitle || track.more_info?.album || ""}</p>
                </div>
                <button
                  class="add-btn {exists ? 'exists' : ''}"
                  disabled={exists}
                  onclick={() => selectedPlaylist && addTrackToPlaylist(track, selectedPlaylist.id)}
                >{exists ? "Added" : "Add"}</button>
              </li>
            {/each}
          {/if}
        </ul>
      </div>
    {/snippet}
  </Sheet>
</div>

<style>
  .library { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.5rem; }
  .library-inner { padding-top: 10px; width: 100%; overflow-y: auto; max-height: 90dvh; padding-bottom: 10dvh; }
  .header-row { display: flex; flex-direction: row; justify-content: space-between; padding: 0 0.5rem; }
  .title { font-size: 1.5rem; position: relative; }
  .title-row { display: inline-flex; gap: 0.5rem; align-items: center; }
  .title-icon { width: 1.5rem; height: 1.5rem; }
  .font-bold { font-weight: 700; }
  .menu-wrap { position: relative; }
  .menu-trigger { padding: 0; border: none; background: transparent; cursor: pointer; }
  .menu-icon { width: 1.5rem; height: 1.5rem; }
  .menu-panel {
    position: absolute; right: 0; top: 100%;
    background: #fff; border: 1px solid rgba(0,0,0,0.1); border-radius: 0.5rem;
    display: flex; flex-direction: column; min-width: 8rem; z-index: 10;
    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
  }
  :global(.dark) .menu-panel { background: #1f2937; border-color: rgba(255,255,255,0.1); }
  .menu-item { display: flex; gap: 0.5rem; align-items: center; padding: 0.5rem 0.75rem; border: none; background: transparent; cursor: pointer; color: #000; text-align: left; }
  :global(.dark) .menu-item { color: #fff; }
  .menu-item-icon { width: 1.25rem; height: 1.25rem; }
  .playlist-list { display: flex; flex-direction: column-reverse; }

  /* Playlist detail screen */
  .pl-detail { height: 100dvh; width: 100%; overflow-y: auto; position: relative; padding-top: 10px; padding-bottom: 27dvh; }
  .pl-splash { height: 33dvh; width: 100%; position: relative; overflow: hidden; background: linear-gradient(135deg, #6d28d9, #db2777); border-radius: 0 0 1rem 1rem; }
  .pl-splash-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; will-change: transform; }
  .pl-splash-fallback { position: absolute; inset: 0; display: grid; place-items: center; color: rgba(255,255,255,0.85); }
  .pl-splash-icon { width: 4.5rem; height: 4.5rem; }
  .pl-splash-shade { position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(0,0,0,0.15), transparent 35%, rgba(0,0,0,0.7)); }
  .pl-back { position: absolute; top: 0.75rem; left: 0.75rem; width: 2.4rem; height: 2.4rem; padding: 0; border-radius: 999px; border: none; display: grid; place-items: center; color: #fff; background: rgba(0,0,0,0.35); backdrop-filter: blur(10px); cursor: pointer; }
  .pl-back svg { width: 1.35rem; height: 1.35rem; }
  .pl-splash-info { position: absolute; left: 1rem; right: 5.4rem; bottom: 0.9rem; color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,0.5); }
  .pl-splash-title { font-size: 1.5rem; font-weight: 800; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pl-splash-meta { font-size: 0.8125rem; opacity: 0.9; }
  .pl-play-fab { position: absolute; right: 1rem; bottom: 0.8rem; width: 3.4rem; height: 3.4rem; padding: 0; display: grid; place-items: center; border-radius: 999px; border: 1px solid rgba(255,255,255,0.45); background: rgba(255,255,255,0.22); color: #fff; backdrop-filter: blur(16px) saturate(1.4); -webkit-backdrop-filter: blur(16px) saturate(1.4); box-shadow: 0 8px 24px rgba(0,0,0,0.25); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform 150ms, background-color 150ms; }
  .pl-play-fab:active { transform: scale(0.93); background: rgba(255,255,255,0.34); }
  .pl-play-fab:disabled { opacity: 0.4; cursor: default; }
  .pl-play-fab svg { width: 1.5rem; height: 1.5rem; margin-left: 0.15rem; }
  :global(.dark) .pl-play-fab { background: rgba(255,255,255,0.16); border-color: rgba(255,255,255,0.28); }
  .pl-dock { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(10.75dvh + env(safe-area-inset-bottom)); width: 100%; max-width: 420px; display: flex; justify-content: center; pointer-events: none; z-index: 30; transition: bottom 200ms; }
  .pl-dock.raised { bottom: calc(19.75dvh + env(safe-area-inset-bottom)); }
  .pl-dock-panel { pointer-events: auto; display: flex; align-items: center; gap: 0.35rem; padding: 0.4rem; border-radius: 1.25rem; background: rgba(255,255,255,0.85); border: 1px solid rgba(255,255,255,0.7); backdrop-filter: blur(22px) saturate(1.4); -webkit-backdrop-filter: blur(22px) saturate(1.4); box-shadow: 0 10px 30px rgba(0,0,0,0.16); }
  :global(.dark) .pl-dock-panel { background: rgba(24,24,27,0.86); border-color: rgba(255,255,255,0.1); box-shadow: 0 10px 30px rgba(0,0,0,0.4); }
  .pl-dock-btn { width: 3.3rem; height: 3.3rem; padding: 0; display: grid; place-items: center; border-radius: 0.95rem; border: none; background: transparent; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color 150ms, transform 150ms, color 150ms; }
  .pl-dock-btn svg { width: 1.55rem; height: 1.55rem; }
  .pl-dock-btn:active { background: rgba(124,58,237,0.14); color: #7c3aed; transform: scale(0.94); }
  :global(.dark) .pl-dock-btn:active { background: rgba(139,92,246,0.2); color: #a78bfa; }
  .pl-dock-btn:disabled { opacity: 0.35; cursor: default; }
  .pl-empty { padding: 2rem 1rem; text-align: center; color: rgba(0,0,0,0.6); font-size: 0.95rem; }
  :global(.dark) .pl-empty { color: rgba(255,255,255,0.6); }
  .pl-empty-sub { font-size: 0.8rem; opacity: 0.75; margin-top: 0.25rem; }
  .pl-tracks { padding: 0 0.5rem; display: flex; flex-direction: column; }
  .pl-swipe-wrap { position: relative; overflow: hidden; touch-action: pan-y; list-style: none; }
  .pl-swipe-layer { position: absolute; inset: 0; z-index: 0; display: flex; align-items: center; justify-content: flex-end; background: #7c3aed; opacity: 0; transition: opacity 120ms linear; }
  .pl-swipe-layer.active { opacity: 1; }
  .pl-swipe-layer.armed { background: #6d28d9; }
  :global(.dark) .pl-swipe-layer { background: #8b5cf6; }
  :global(.dark) .pl-swipe-layer.armed { background: #7c3aed; }
  .pl-swipe-btn { width: 92px; height: 100%; padding: 0 0.5rem; border: none; background: transparent; color: #fff; display: flex; flex-direction: row; align-items: center; justify-content: center; gap: 0.3rem; font-size: 0.75rem; font-weight: 700; cursor: pointer; touch-action: manipulation; }
  .pl-swipe-icon { width: 1.15rem; height: 1.15rem; flex-shrink: 0; }
  .pl-track { position: relative; z-index: 1; background: #fff; display: flex; align-items: center; gap: 0.5rem; padding: 0.45rem 0.25rem; border-bottom: 1px solid rgba(0,0,0,0.07); transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1); will-change: transform; }
  .pl-track.dragging { transition: none; }
  :global(.dark) .pl-track { background: #000; border-bottom-color: rgba(255,255,255,0.08); }
  @media (prefers-reduced-motion: reduce) { .pl-track { transition: none; } }
  .pl-track-index { width: 1.25rem; text-align: center; font-size: 0.75rem; color: rgba(0,0,0,0.45); flex-shrink: 0; }
  :global(.dark) .pl-track-index { color: rgba(255,255,255,0.45); }
  .pl-track-cover { width: 2.6rem; height: 2.6rem; border-radius: 0.45rem; object-fit: cover; flex-shrink: 0; }
  .pl-track-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
  .pl-track-title { font-size: 0.875rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pl-track-artist { font-size: 0.75rem; color: rgba(0,0,0,0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .pl-track-artist { color: rgba(255,255,255,0.55); }
  .pl-track-actions { display: flex; gap: 0.2rem; flex-shrink: 0; }
  .pl-mini-btn { width: 1.85rem; height: 1.85rem; padding: 0; display: grid; place-items: center; border-radius: 999px; border: none; background: rgba(0,0,0,0.06); color: inherit; font-size: 0.95rem; cursor: pointer; }
  :global(.dark) .pl-mini-btn { background: rgba(255,255,255,0.1); }
  .pl-mini-btn:disabled { opacity: 0.3; cursor: default; }
  .pl-mini-btn.remove { color: #ef4444; font-size: 1.1rem; }
  :global(.dark) .pl-mini-btn.remove { color: #f87171; }

  /* Add songs sheet */
  .add-title { font-size: 1.125rem; font-weight: 700; }
  .add-body { width: 100%; display: flex; flex-direction: column; gap: 0.75rem; color: #000; }
  :global(.dark) .add-body { color: #fff; }
  .add-input { width: 100%; padding: 0.6rem 0.75rem; font-size: 16px; border-radius: 0.5rem; border: 1px solid rgba(0,0,0,0.2); background: rgba(255,255,255,0.5); color: #000; outline: none; box-shadow: none; }
  :global(.dark) .add-input { border-color: rgba(255,255,255,0.2); background: rgba(255,255,255,0.06); color: #fff; }
  .add-input:focus { border-color: #7c3aed; }
  .add-list { display: flex; flex-direction: column; gap: 0.25rem; overflow-y: auto; max-height: 55dvh; }
  .add-empty { font-size: 0.8125rem; color: rgba(0,0,0,0.55); text-align: center; padding: 1rem 0; }
  :global(.dark) .add-empty { color: rgba(255,255,255,0.55); }
  .add-row { display: flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.25rem; border-bottom: 1px solid rgba(0,0,0,0.08); }
  :global(.dark) .add-row { border-bottom-color: rgba(255,255,255,0.08); }
  .add-cover { width: 2.4rem; height: 2.4rem; border-radius: 0.4rem; object-fit: cover; flex-shrink: 0; }
  .add-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
  .add-name { font-size: 0.875rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .add-artist { font-size: 0.75rem; color: rgba(0,0,0,0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .add-artist { color: rgba(255,255,255,0.55); }
  .add-btn { padding: 0.35rem 0.7rem; border-radius: 999px; border: none; background: #7c3aed; color: #fff; font-size: 0.75rem; font-weight: 600; cursor: pointer; flex-shrink: 0; }
  .add-btn.exists { background: rgba(0,0,0,0.15); color: rgba(0,0,0,0.6); cursor: default; }
  :global(.dark) .add-btn.exists { background: rgba(255,255,255,0.15); color: rgba(255,255,255,0.6); }
</style>
