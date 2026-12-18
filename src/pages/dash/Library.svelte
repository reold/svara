<script lang="ts">
  import { decodeHtml } from "../../lib/text";

  import { onMount } from "svelte";
  import { config, useLibrary } from "../../storage.svelte";
  import { JioSaavnSource } from "../../source.svelte";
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

  let menuOpen = $state(false);
  let selectedId = $state<string | null>(null);
  let parallax = $state(0);

  let editMode = $state(false);
  let editList = $state<TrackT[]>([]);
  let plDrag = $state({
    active: false,
    index: -1,
    startY: 0,
    offsetY: 0,
    height: 0,
  });

  let selectedPlaylist = $derived.by(() => {
    if (selectedId === "liked") {
      return {
        id: "liked",
        title: "Liked songs",
        description: "",
        tracks: likedTracks,
      } as any;
    }
    if (selectedId === "recent") {
      return {
        id: "recent",
        title: "Recently played",
        description: "",
        tracks: recentTracks,
      } as any;
    }
    return library.carter.playlists.find((p) => p.id === selectedId) ?? null;
  });

  let isRealPlaylist = $derived(
    !!selectedId && library.carter.playlists.some((p) => p.id === selectedId),
  );

  let likedTracks = $derived.by(() => { $config; return useLibrary.liked.getAll(); });
  let recentTracks = $derived.by(() => { $config; return useLibrary.recent.getAll(); });
  let downloadedTracks = $derived.by(() => { $config; return useLibrary.download.downloadedTracks(); });

  let addOpen = $state(false);
  let addQuery = $state("");
  let addLoading = $state(false);
  let addResults = $state<any[]>([]);
  let addSearchError = $state(false);
  let addTimer: ReturnType<typeof setTimeout> | null = null;

  onMount(async () => {
    if (!$config.connections.jiosaavn.active) {
      library.jiosaavn.show = false;
    } else {
      // JioSaavn library is local (playlists/liked/recent); no remote stats call.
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
    editMode = false;
    editList = [];
  };

  const toggleEdit = () => {
    if (!selectedPlaylist) return;
    if (editMode) {
      useLibrary.playlist.reorder(selectedPlaylist.id, editList);
      editMode = false;
      editList = [];
    } else {
      plSwipe.open = null;
      editList = [...selectedPlaylist.tracks];
      editMode = true;
    }
  };

  const removeInEdit = (track: TrackT) => {
    if (!selectedPlaylist) return;
    removeTrack(selectedPlaylist.id, track);
    editList = editList.filter(
      (item) => !(item.meta.id === track.meta.id && item.url === track.url),
    );
  };

  let plReorderMove: ((e: PointerEvent) => void) | null = null;
  let plReorderUp: (() => void) | null = null;
  let plReorderCancel: (() => void) | null = null;

  const stopReorderListeners = () => {
    if (plReorderMove) window.removeEventListener("pointermove", plReorderMove);
    if (plReorderUp) {
      window.removeEventListener("pointerup", plReorderUp);
      window.removeEventListener("pointercancel", plReorderUp);
    }
    plReorderMove = null;
    plReorderUp = null;
    plReorderCancel = null;
  };

  const startReorder = (e: PointerEvent, index: number) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();

    const row = (e.currentTarget as HTMLElement).closest("li");
    const height = row?.getBoundingClientRect().height ?? 56;

    plDrag.active = true;
    plDrag.index = index;
    plDrag.startY = e.clientY;
    plDrag.offsetY = 0;
    plDrag.height = height;
    try {
      navigator.vibrate?.(6);
    } catch {}

    plReorderMove = (ev: PointerEvent) => {
      if (!plDrag.active) return;
      ev.preventDefault();
      plDrag.offsetY = ev.clientY - plDrag.startY;

      const half = plDrag.height / 2;
      if (plDrag.offsetY > half && plDrag.index < editList.length - 1) {
        const from = plDrag.index;
        const next = [...editList];
        [next[from], next[from + 1]] = [next[from + 1], next[from]];
        editList = next;
        plDrag.index = from + 1;
        plDrag.startY += plDrag.height;
        plDrag.offsetY = ev.clientY - plDrag.startY;
        try {
          navigator.vibrate?.(4);
        } catch {}
      } else if (plDrag.offsetY < -half && plDrag.index > 0) {
        const from = plDrag.index;
        const next = [...editList];
        [next[from], next[from - 1]] = [next[from - 1], next[from]];
        editList = next;
        plDrag.index = from - 1;
        plDrag.startY -= plDrag.height;
        plDrag.offsetY = ev.clientY - plDrag.startY;
        try {
          navigator.vibrate?.(4);
        } catch {}
      }
    };

    plReorderUp = () => {
      if (!plDrag.active) return;
      plDrag.active = false;
      plDrag.index = -1;
      plDrag.offsetY = 0;
      stopReorderListeners();
      if (selectedPlaylist) {
        useLibrary.playlist.reorder(selectedPlaylist.id, editList);
      }
    };

    window.addEventListener("pointermove", plReorderMove, { passive: false });
    window.addEventListener("pointerup", plReorderUp);
    window.addEventListener("pointercancel", plReorderUp);
  };

  const openAddSongs = () => {
    editMode = false;
    editList = [];
    addQuery = "";
    addResults = [];
    addOpen = true;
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
      shuffle ? "Shuffling" : "Playing",
      playlist.title,
      1500,
      shuffle ? "shuffle" : "play",
    );
  };

  const removeTrack = (playlistId: string, track: TrackT) => {
    useLibrary.playlist.remove(playlistId, track.meta.id);
    showToast("Removed", track.meta.title, 1500, "check");
  };

  const queueTrack = async (track: TrackT) => {
    await usePlayer.playback.appendQueue(track.meta, track.url);
    showToast("Added to queue:", track.meta.title, 1500, "check");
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
      addSearchError = false;
      return;
    }
    if (addTimer) clearTimeout(addTimer);
    addTimer = setTimeout(async () => {
      addLoading = true;
      try {
        const data = await JioSaavnSource.query(query, { kind: "track" });
        addResults = (data?.results || []).slice(0, 15);
        addSearchError = false;
      } catch {
        addResults = [];
        addSearchError = true;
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
    showToast("Added to", playlist.title, 1500, "check");
  };
</script>

<div class="library" style="display: {$ViewInfo.tab == TabEnum.library ? 'block' : 'none'};">
  {#if selectedPlaylist}
    <div class="pl-detail" onscroll={(e) => (parallax = e.currentTarget.scrollTop)}>
      <div class="pl-splash">
        {#if selectedPlaylist.tracks.find((t: any) => t?.meta?.img)}
          <img
            src={selectedPlaylist.tracks.find((t: any) => t?.meta?.img)?.meta.img}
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
        {#if isRealPlaylist}
        <button
          class="pl-edit-fab {editMode ? 'active' : ''}"
          aria-label={editMode ? "done editing" : "edit playlist"}
          title={editMode ? "Done" : "Edit"}
          onclick={toggleEdit}
        >
          {#if editMode}
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
            </svg>
          {:else}
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
              <path stroke-linecap="round" stroke-linejoin="round" d="m16.862 4.487 2.651 2.651M19.5 4.5a2.121 2.121 0 0 1 3 3L7.5 22.5l-4.5 1.5 1.5-4.5L19.5 4.5Z" transform="translate(-2 -3) scale(0.92)" />
            </svg>
          {/if}
        </button>
        {/if}
        <button
          class="pl-play-fab"
          aria-label="download playlist"
          title="Download"
          disabled={selectedPlaylist.tracks.length === 0}
          onclick={async () => {
            await useLibrary.download.playlist(selectedPlaylist);
            showToast("Downloaded", selectedPlaylist.title, 1500, "check");
          }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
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

      {#if (editMode ? editList : selectedPlaylist.tracks).length === 0}
        <div class="pl-empty">
          <p>No songs here yet.</p>
          <p class="pl-empty-sub">Tap Add songs to search and add tracks.</p>
        </div>
      {:else if editMode}
        <ul class="pl-tracks editing">
          {#each editList as track, i (track.meta.id + "-" + track.url)}
            {@const key = track.meta.id + "-" + track.url}
            <li class="pl-swipe-wrap">
              <div
                class="pl-track edit {plDrag.active && plDrag.index === i ? 'lifted' : ''}"
                style={plDrag.active && plDrag.index === i
                  ? `transform: translateY(${plDrag.offsetY}px); transition: none; z-index: 6;`
                  : ""}
              >
                <button
                  class="pl-remove-btn"
                  aria-label="remove track"
                  onclick={() => removeInEdit(track)}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <path stroke-linecap="round" d="M7 7l10 10M17 7 7 17" />
                  </svg>
                </button>
                <span class="pl-track-index">{i + 1}</span>
                {#if track.meta.img}
                  <img src={track.meta.img} alt="" class="pl-track-cover" loading="lazy" />
                {/if}
                <div class="pl-track-info">
                  <p class="pl-track-title">{decodeHtml(track.meta.title)}</p>
                  <p class="pl-track-artist">{decodeHtml(track.meta.artist)}{track.meta.album ? ` · ${track.meta.album}` : ""}</p>
                </div>
                <span
                  class="pl-drag-handle"
                  role="button"
                  tabindex="0"
                  aria-label="drag to reorder"
                  title="Drag to reorder"
                  onpointerdown={(e) => startReorder(e, i)}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="4" y="6" width="16" height="2" rx="1" />
                    <rect x="4" y="11" width="16" height="2" rx="1" />
                    <rect x="4" y="16" width="16" height="2" rx="1" />
                  </svg>
                </span>
              </div>
            </li>
          {/each}
        </ul>
      {:else}
        <ul class="pl-tracks">
          {#each selectedPlaylist.tracks as track, i (track.meta.id + "-" + track.url)}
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
                  <p class="pl-track-title">{decodeHtml(track.meta.title)}</p>
                  <p class="pl-track-artist">{decodeHtml(track.meta.artist)}{track.meta.album ? ` · ${track.meta.album}` : ""}</p>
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
          {#if isRealPlaylist}
          <button
            class="pl-dock-btn"
            aria-label="add songs"
            title="Add songs"
            onclick={openAddSongs}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" />
            </svg>
          </button>
          {/if}
        </div>
      </div>
    </div>
  {:else}
    <div class="library-inner">
      {#if likedTracks.length > 0 || recentTracks.length > 0}
        <div class="header-row">
          <p class="title"><span class="title-row"><span class="font-bold">Collections</span></span></p>
        </div>
        <ul class="playlist-list">
          {#if likedTracks.length > 0}
            <Track
              track={{
                title: "Liked songs",
                subtitle: `${likedTracks.length} track${likedTracks.length > 1 ? "s" : ""}`,
                image: likedTracks[0]?.meta?.img,
              }}
              onPlay={() => openPlaylist("liked")}
              onMoreActions={() => openPlaylist("liked")}
            />
          {/if}
          {#if recentTracks.length > 0}
            <Track
              track={{
                title: "Recently played",
                subtitle: `${recentTracks.length} track${recentTracks.length > 1 ? "s" : ""}`,
                image: recentTracks[0]?.meta?.img,
              }}
              onPlay={() => openPlaylist("recent")}
              onMoreActions={() => openPlaylist("recent")}
            />
          {/if}
        </ul>
      {/if}

      {#if downloadedTracks.length > 0}
        <div class="header-row">
          <p class="title"><span class="title-row"><span class="font-bold">Downloaded</span></span></p>
        </div>
        <ul class="playlist-list">
          {#each downloadedTracks as track, i (track.meta.id + "-" + i)}
            <Track
              track={{ title: track.meta.title, subtitle: track.meta.artist, image: track.meta.img }}
              onPlay={() => usePlayer.playback.play(track.meta, track.url)}
            />
          {/each}
        </ul>
      {/if}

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
          {:else if addSearchError}
            <li class="add-empty">Search failed. Try again.</li>
          {:else if addQuery.trim() === ''}
            <li class="add-empty">Type a song name to find tracks.</li>
          {:else if addResults.length === 0}
            <li class="add-empty">No tracks found.</li>
          {:else}
            {#each addResults as track (track.id)}
              {@const exists = selectedPlaylist?.tracks.some((t: any) => t.meta.id === track.id)}
              <li class="add-row">
                {#if track.image}
                  <img src={track.image} alt="" class="add-cover" loading="lazy" />
                {/if}
                <div class="add-info">
                  <p class="add-name">{decodeHtml(track.title)}</p>
                  <p class="add-artist">{decodeHtml(track.subtitle || track.more_info?.album || "")}</p>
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
  .pl-splash-info { position: absolute; left: 1rem; right: 9.4rem; bottom: 1rem; color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,0.58); }
  .pl-splash-title { font-size: 1.5rem; font-weight: 800; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pl-splash-meta { font-size: 0.8125rem; opacity: 0.9; }
  .pl-play-fab { position: absolute; right: 1rem; bottom: 0.8rem; width: 4.25rem; height: 4.25rem; padding: 0; display: grid; place-items: center; border-radius: 999px; border: 1px solid rgba(255,255,255,0.45); background: rgba(255,255,255,0.22); color: #fff; backdrop-filter: blur(16px) saturate(1.4); -webkit-backdrop-filter: blur(16px) saturate(1.4); box-shadow: 0 8px 24px rgba(0,0,0,0.25); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform 150ms, background-color 150ms; }
  .pl-play-fab:active { transform: scale(0.93); background: rgba(255,255,255,0.34); }
  .pl-play-fab:disabled { opacity: 0.4; cursor: default; }
  .pl-play-fab svg { width: 1.85rem; height: 1.85rem; margin-left: 0.18rem; }
  :global(.dark) .pl-play-fab { background: rgba(255,255,255,0.16); border-color: rgba(255,255,255,0.28); }
  .pl-edit-fab { position: absolute; right: 5.85rem; bottom: 1.42rem; width: 3rem; height: 3rem; padding: 0; display: grid; place-items: center; border-radius: 999px; border: 1px solid rgba(255,255,255,0.4); background: rgba(255,255,255,0.2); color: #fff; backdrop-filter: blur(16px) saturate(1.4); -webkit-backdrop-filter: blur(16px) saturate(1.4); box-shadow: 0 6px 18px rgba(0,0,0,0.2); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform 150ms, background-color 150ms; }
  .pl-edit-fab svg { width: 1.3rem; height: 1.3rem; }
  .pl-edit-fab:active { transform: scale(0.93); background: rgba(255,255,255,0.32); }
  .pl-edit-fab.active { background: #7c3aed; border-color: #7c3aed; color: #fff; }
  :global(.dark) .pl-edit-fab { background: rgba(255,255,255,0.14); border-color: rgba(255,255,255,0.26); }
  :global(.dark) .pl-edit-fab.active { background: #7c3aed; border-color: #7c3aed; }
  .pl-dock { position: fixed; left: 50%; margin-left: calc(min(100vw, 420px) / 2 - 1rem); transform: translateX(-100%); bottom: calc(10.75dvh + env(safe-area-inset-bottom)); display: flex; justify-content: flex-end; pointer-events: none; z-index: 30; transition: bottom 200ms; }
  .pl-dock.raised { bottom: calc(19.75dvh + env(safe-area-inset-bottom)); }
  .pl-dock-panel { pointer-events: auto; display: flex; flex-direction: column; align-items: center; gap: 0.35rem; padding: 0.4rem; border-radius: 1.25rem; background: rgba(255,255,255,0.85); border: 1px solid rgba(255,255,255,0.7); backdrop-filter: blur(22px) saturate(1.4); -webkit-backdrop-filter: blur(22px) saturate(1.4); box-shadow: 0 10px 30px rgba(0,0,0,0.16); }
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
  :global(.dark) .pl-swipe-layer { background: #7c3aed; }
  :global(.dark) .pl-swipe-layer.armed { background: #7c3aed; }
  .pl-swipe-btn { width: 92px; height: 100%; padding: 0 0.5rem; border: none; background: transparent; color: #fff; display: flex; flex-direction: row; align-items: center; justify-content: center; gap: 0.3rem; font-size: 0.75rem; font-weight: 700; cursor: pointer; touch-action: manipulation; }
  .pl-swipe-icon { width: 1.15rem; height: 1.15rem; flex-shrink: 0; }
  .pl-track { position: relative; z-index: 1; background: #fff; display: flex; align-items: center; gap: 0.5rem; padding: 0.45rem 0.25rem; border-bottom: 1px solid rgba(0,0,0,0.07); transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1); will-change: transform; }
  .pl-track.dragging { transition: none; }
  :global(.dark) .pl-track { background: #000; border-bottom-color: rgba(255,255,255,0.08); }
  @media (prefers-reduced-motion: reduce) { .pl-track { transition: none; } }
  .pl-track-index { width: 1.25rem; text-align: center; font-size: 0.75rem; color: rgba(0,0,0,0.6); flex-shrink: 0; }
  :global(.dark) .pl-track-index { color: rgba(255,255,255,0.45); }
  .pl-track-cover { width: 2.6rem; height: 2.6rem; border-radius: 0.45rem; object-fit: cover; flex-shrink: 0; }
  .pl-track-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
  .pl-track-title { font-size: 0.875rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pl-track-artist { font-size: 0.75rem; color: rgba(0,0,0,0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .pl-track-artist { color: rgba(255,255,255,0.55); }
  .pl-track.edit { padding: 0.45rem 0.15rem 0.45rem 0.1rem; }
  .pl-track.lifted { background: rgba(255,255,255,0.98); border-radius: 0.75rem; box-shadow: 0 10px 26px rgba(0,0,0,0.18); position: relative; }
  :global(.dark) .pl-track.lifted { background: #18181b; box-shadow: 0 10px 26px rgba(0,0,0,0.55); }
  .pl-remove-btn { width: 1.55rem; height: 1.55rem; flex: none; padding: 0; display: grid; place-items: center; border-radius: 999px; border: none; background: #ef4444; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform 150ms; }
  .pl-remove-btn:active { transform: scale(0.9); }
  .pl-remove-btn svg { width: 0.85rem; height: 0.85rem; }
  .pl-drag-handle { flex: none; width: 2.1rem; height: 2.6rem; display: grid; place-items: center; color: rgba(0,0,0,0.5); cursor: grab; touch-action: none; -webkit-tap-highlight-color: transparent; }
  .pl-drag-handle:active { cursor: grabbing; color: rgba(0,0,0,0.6); }
  .pl-drag-handle svg { width: 1.35rem; height: 1.35rem; }
  :global(.dark) .pl-drag-handle { color: rgba(255,255,255,0.4); }
  :global(.dark) .pl-drag-handle:active { color: rgba(255,255,255,0.65); }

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
