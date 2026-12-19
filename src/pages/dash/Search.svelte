<script lang="ts">
  import { decodeHtml } from "../../lib/text";

  import { fade, fly } from "svelte/transition";

  import Track from "../../lib/Track.svelte";
  import { JioSaavnSource } from "../../source.svelte";
  import { usePlayer } from "../../player.svelte";
  import { TabEnum, ViewInfo } from "../../store.svelte";
import ActionSheet from "../../components/ActionSheet.svelte";
  import { showToast } from "../../lib/toast.svelte";

  import { config } from "../../storage.svelte";

  let searchRes = $state({ loading: false } as {
    loading: boolean;
    query: string;
    playlists?: {
      query: string;
      total: number;
      results: {
        id: string;
        primaryArtists: string;
        title: string;
        subtitle: string;
        image: string;
        perma_url: string;
        more_info: {
          language: string;
          song_count: string;
          firstname: string;
          lastname: string;
        };
      }[];
    };
    songs?: {
      query: string;
      total: number;
      results: {
        id: string;
        primaryArtists: string;
        title: string;
        language: string;
        subtitle: string;
        image: string;
        perma_url: string;
        urls: string;
        more_info: {
          encrypted_media_url: string;
          music: string;
          album: string;
          artistMap: {
            primary_artists: { name: string }[];
          };
        };
      }[];
    };
  });

  let searchOpts = $state({
    text: "",
    kind: "track" as "track" | "playlist",
  });
  let showClearText: boolean = $state(false);

  let playlistSheetOpen = $state(false);
  let playlistSheetTitle = $state("");
  let playlistSheetImage = $state("");
  let playlistSheetTracks = $state<any[]>([]);
  let playlistSheetLoading = $state(false);

  const openSearchPlaylist = async (playlist: any) => {
    playlistSheetTitle = playlist.title || "Playlist";
    playlistSheetImage = (playlist.image || "").replace("150x150", "500x500");
    playlistSheetTracks = [];
    playlistSheetLoading = true;
    playlistSheetOpen = true;
    try {
      const data = await JioSaavnSource.helpers.fetchPlaylist(playlist.id);
      const list = data?.list || [];
      const converted = await Promise.all(
        list.map((t: any) => JioSaavnSource.helpers.toTrackT(t)),
      );
      playlistSheetTracks = converted.filter(Boolean);
    } catch {
      playlistSheetTracks = [];
    } finally {
      playlistSheetLoading = false;
    }
  };

  const playSearchPlaylist = (shuffle = false) => {
    if (playlistSheetTracks.length === 0) return;
    const list = shuffle
      ? [...playlistSheetTracks].sort(() => Math.random() - 0.5)
      : playlistSheetTracks;
    list.forEach((t, i) => {
      if (i === 0) usePlayer.playback.play(t.meta, t.url);
      else usePlayer.playback.appendQueue(t.meta, t.url);
    });
    playlistSheetOpen = false;
  };

  let inputValue = $state("");

  const throttleFunc = (func: (...args: any[]) => any, delay: number = 500) => {
    let timeout: NodeJS.Timeout | null = null;

    return (...args: any[]) => {
      if (!timeout) {
        timeout = setTimeout(() => {
          func(...args);
          timeout = null;
        }, delay);
      }
    };
  };

  const fetchWithCustomCache = async (
    id: string,
    func: () => any,
    cacheDuration: number,
  ): Promise<{ content: any; hit: boolean } | undefined> => {
    const now = Date.now();
    const key = `cache-${id}`;

    if (localStorage.getItem(key)) {
      if (!localStorage.getItem(key)) return;

      const cached = JSON.parse(localStorage.getItem(key) as string);
      if (cached) {
        if (now < cached.expiry) {
          return { content: cached.data, hit: true };
        } else {
          localStorage.removeItem(key);
        }
      }
    }

    const data = await func();

    localStorage.setItem(
      key,
      JSON.stringify({
        data,
        expiry: now + cacheDuration,
      }),
    );

    return { content: data, hit: false };
  };

  const handleSearch = () => {
    let query = searchOpts.text;

    if (!query || query.length < 3) return;

    if (
      searchOpts.kind == "playlist" &&
      searchRes.playlists &&
      searchRes.playlists?.query == query
    )
      return;
    if (
      searchOpts.kind == "track" &&
      searchRes.songs &&
      searchRes.songs?.query == query
    )
      return;

    searchRes.loading = true;

    fetchWithCustomCache(
      `search-${searchOpts.kind}-${query}`,
      () => {
        return JioSaavnSource.query(query, { kind: searchOpts.kind });
      },
      60 * 60 * 1000,
    ).then((resp) => {
      if (!resp) {
        searchRes.loading = false;
        return;
      }

      let data = resp.content;

      searchRes.query = query;

      switch (searchOpts.kind) {
        case "playlist":
          searchRes.playlists = { ...data, query };
          break;
        case "track":
          searchRes.songs = { ...data, query };
          break;
      }
    }).catch(() => {
      // leave results empty
    }).finally(() => {
      searchRes.loading = false;
    });
  };

  const handleThrottledSearch = throttleFunc(handleSearch, 1000);

  const formatDuration = (seconds: any) => {
    if (typeof seconds !== "number" || !Number.isFinite(seconds)) return "";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  $effect(() => {
    searchOpts.kind;
    handleThrottledSearch();
  });
</script>

<div class="search-bar-wrap" style="display: {$ViewInfo.tab == TabEnum.search ? 'block' : 'none'};">
  <div class="search-bar" transition:fly={{ duration: 500, y: -100 }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="search-icon {searchRes.loading ? 'loading' : ''}">
      <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
    </svg>

    <input
      bind:value={inputValue}
      type="text"
      class="search-input {showClearText ? 'w90' : 'w95'}"
      placeholder="find songs & playlists"
      onkeydown={(e: KeyboardEvent) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      oninput={(e: Event) => {
        const target = e.target as HTMLInputElement;
        searchOpts.text = target.value.trim();

        if (searchOpts.text == "") {
          return;
        }

        showClearText = target.value.length > 2;

        handleThrottledSearch();
      }}
    />

    {#if showClearText}
      <button class="clear-btn" aria-label="clear search text" transition:fade={{ duration: 100 }} onclick={() => (inputValue = "")}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="clear-icon">
          <path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z" clip-rule="evenodd" />
        </svg></button
      >
    {/if}

  <ActionSheet bind:visible={playlistSheetOpen} id="search-playlist">
    {#snippet body()}
      <div class="sp-head">
        {#if playlistSheetImage}
          <img src={playlistSheetImage} alt="" class="sp-cover" />
        {/if}
        <div class="sp-info">
          <p class="sp-title">{playlistSheetTitle}</p>
          <p class="sp-sub">
            {playlistSheetLoading
              ? "Loading songs…"
              : `${playlistSheetTracks.length} track${playlistSheetTracks.length === 1 ? "" : "s"}`}
          </p>
        </div>
      </div>
      <div class="sp-actions">
        <button
          class="sp-btn"
          disabled={playlistSheetTracks.length === 0}
          onclick={() => playSearchPlaylist(false)}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5.5v13l11-6.5-11-6.5Z" />
          </svg>
          Play
        </button>
        <button
          class="sp-btn"
          disabled={playlistSheetTracks.length === 0}
          onclick={() => playSearchPlaylist(true)}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22m-4-4 4 4-4 4M2 6h1.9c1.5 0 2.9.9 3.6 2.2M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8M18 14l4 4-4 4" />
          </svg>
          Shuffle
        </button>
      </div>
      <div class="sp-list">
        {#if playlistSheetLoading}
          <p class="sp-empty">Loading songs…</p>
        {:else if playlistSheetTracks.length === 0}
          <p class="sp-empty">No songs found.</p>
        {:else}
          {#each playlistSheetTracks as track, i (track.meta.id + "-" + i)}
            <button class="sp-row" onclick={() => usePlayer.playback.play(track.meta, track.url)}>
              <span class="sp-index">{i + 1}</span>
              {#if track.meta.img}
                <img src={track.meta.img} alt="" class="sp-row-cover" />
              {/if}
              <div class="sp-row-info">
                <p class="sp-row-title">{decodeHtml(track.meta.title)}</p>
                <p class="sp-row-artist">{decodeHtml(track.meta.artist)}</p>
              </div>
            </button>
          {/each}
        {/if}
      </div>
    {/snippet}
  </ActionSheet>
  </div>
</div>
<div class="search-results {searchRes.loading ? 'loading' : ''}" style="display: {$ViewInfo.tab == TabEnum.search ? 'flex' : 'none'};" transition:fade={{ duration: 1000 }}>
  <div class="results-header">
    <ul class="kind-toggle">
        {#each [{ name: "songs", value: "track" }, { name: "playlists", value: "playlist" }] as item}
          <button
            aria-pressed={searchOpts.kind == item.value}
            onclick={() => (searchOpts.kind = item.value as "track" | "playlist")}
            class="kind-btn {searchOpts.kind == item.value ? 'active' : ''}">{item.name}</button
          >
        {/each}
      </ul>
    </div>
  {#if searchRes.songs}
    {#if searchOpts.kind == "playlist" && searchRes.playlists}
      {#each searchRes.playlists.results || [] as playlist (playlist.id)}
        <button class="search-playlist-row" onclick={() => openSearchPlaylist(playlist)}>
          {#if playlist.image}
            <img
              src={playlist.image.replace("150x150", "500x500")}
              alt=""
              class="search-playlist-cover"
            />
          {/if}
          <div class="search-playlist-info">
            <p class="search-playlist-title">{playlist.title}</p>
            <p class="search-playlist-sub">
              {playlist.subtitle || "Playlist"}
            </p>
          </div>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="search-playlist-play"
          >
            <path d="M8 5.5v13l11-6.5-11-6.5Z" />
          </svg>
        </button>
      {/each}
    {:else if searchOpts.kind == "track"}
      {#each searchRes.songs.results || [] as track, ti (track.id)}
        <Track
          {track}
          chips={[
            track.language,
            formatDuration((track as any).duration),
          ]}
          playing={usePlayer.info.meta.id == track.id}
          onPlay={async () => {
            const compactTrack = await JioSaavnSource.helpers.toTrackT(track);
            if (!compactTrack) return;
            usePlayer.playback.play(compactTrack.meta, compactTrack.url);
          }}
          onMoreActions={async () => {
            const compactTrack = await JioSaavnSource.helpers.toTrackT(track);
            if (!compactTrack) return;
            $ViewInfo.sheets.actions = true;
            $ViewInfo.select.track = {
              ...compactTrack,
              perma_url: track.perma_url,
            };
          }}
          onQueue={async () => {
            const compactTrack = await JioSaavnSource.helpers.toTrackT(track);
            if (!compactTrack) return;
            await usePlayer.playback.appendQueue(
              compactTrack.meta,
              compactTrack.url,
            );
            showToast("added to queue", compactTrack.meta.title);
          }}
        />
      {/each}
    {/if}
  {:else}
    <div class="empty-state">
      <h1 class="empty-title">🎶 Search for Music!</h1>
      <p class="empty-text">
        Find your favorite songs, playlists, artists and more!
        {#if $config.connections.jiosaavn.active}
          <span>
            Svara is connected with <b>{$config.connections.jiosaavn.data.meta?.firstname}'s</b>
            ({$config.connections.jiosaavn.data.meta?.username}) JioSaavn Account.
          </span>
        {/if}
      </p>
    </div>
  {/if}
</div>

<style>
  .search-bar-wrap { padding: 10px 0.5rem 0.25rem; color: #000; height: 7dvh; }
  :global(.dark) .search-bar-wrap { color: #fff; }
  .search-bar {
    position: relative; width: 100%; height: 100%;
    background: rgba(0,0,0,0.05);
    border: 1px solid rgba(0,0,0,0.1);
    border-radius: 0.375rem;
    display: flex; flex-direction: row; align-items: center; justify-content: center;
    gap: 0.2ch; font-size: 16px; padding: 0 1ch;
  }
  :global(.dark) .search-bar { background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.1); }
  .search-icon { height: 1.3em; max-width: 5%; color: #71717a; }
  .search-icon.loading { animation: pulse 1s infinite; color: #7c3aed; stroke-width: 2; }
  :global(.dark) .search-icon.loading { color: #7c3aed; }
  .search-input { background: transparent; border: none; outline: none; box-shadow: none; border-radius: 0.375rem; padding: 0; height: 100%; color: #000; text-align: left; }
  :global(.dark) .search-input { color: #fff; }
  .search-input.w90 { width: 90%; }
  .search-input.w95 { width: 95%; }
  .search-input::placeholder { color: rgba(0,0,0,0.58); }
  :global(.dark) .search-input::placeholder { color: rgba(255,255,255,0.5); }
  .clear-btn { padding: 0; margin: 0; height: 75%; max-width: 5%; background: transparent; border: none; cursor: pointer; }
  .clear-icon { height: 1.3em; color: #71717a; }
  .search-results { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 0; max-height: calc(100dvh - 26dvh); height: calc(100dvh - 26dvh); overflow-y: auto; padding-bottom: 1rem; border-radius: 0.75rem 0.75rem 0 0; width: 100%; }
  .search-results > :global(.swipe-wrap) { flex-shrink: 0; }
  .search-results.loading { animation: pulse 1s infinite; }
  .results-header { padding: 0.25rem 0.5rem; display: flex; flex-direction: column; align-items: flex-end; width: 100%; flex-shrink: 0; }
  .kind-toggle { display: flex; gap: 0.15rem; padding: 0.15rem; border-radius: 999px; background: rgba(0,0,0,0.06); }
  :global(.dark) .kind-toggle { background: rgba(255,255,255,0.08); }
  .kind-btn { padding: 0 0.75rem; font-size: 0.75rem; font-weight: 600; height: 1.85rem; border-radius: 999px; border: none; background: transparent; cursor: pointer; color: rgba(0,0,0,0.65); }
  :global(.dark) .kind-btn { color: rgba(255,255,255,0.65); }
  .kind-btn.active { background: #7c3aed; color: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
  :global(.dark) .kind-btn.active { background: #7c3aed; color: #fff; }
  .skeleton-row { width: 100%; height: calc(var(--spacing, 0.25rem) * 18); padding-left: 0.375rem; color: #000; overflow: hidden; display: flex; flex-direction: row; border-top: 1px solid rgba(0,0,0,0.05); background: linear-gradient(to right, #52525b, #71717a); animation: pulse 1s infinite; }
  :global(.dark) .skeleton-row { color: #fff; border-top-color: rgba(255,255,255,0.05); background: linear-gradient(to right, #27272a, #3f3f46); }
  .empty-state { padding: 0 0.5rem; margin: auto 0; width: 100%; flex-shrink: 0; }
  .empty-title { color: #000; font-weight: 600; text-align: center; margin-top: 1em; margin-bottom: 0.5rem; font-size: 1.25rem; border-bottom: 1px solid rgba(0,0,0,0.1); }
  :global(.dark) .empty-title { color: #fff; border-bottom-color: rgba(255,255,255,0.1); }
  .empty-text { color: rgba(0,0,0,0.8); font-size: 0.875rem; }
  :global(.dark) .empty-text { color: rgba(255,255,255,0.8); }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }

  .search-playlist-row { width: 100%; display: flex; align-items: center; gap: 0.75rem; padding: 0.5rem 0.25rem; border: none; border-bottom: 1px solid rgba(0,0,0,0.06); background: transparent; cursor: pointer; text-align: left; color: inherit; flex-shrink: 0; }
  :global(.dark) .search-playlist-row { border-bottom-color: rgba(255,255,255,0.06); }
  .search-playlist-cover { width: 3rem; height: 3rem; border-radius: 0.5rem; object-fit: cover; flex-shrink: 0; }
  .search-playlist-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
  .search-playlist-title { font-size: 0.95rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .search-playlist-sub { font-size: 0.75rem; color: rgba(0,0,0,0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .search-playlist-sub { color: rgba(255,255,255,0.55); }
  .search-playlist-play { width: 1.2rem; height: 1.2rem; color: #7c3aed; flex-shrink: 0; }

  .sp-head { display: flex; align-items: center; gap: 0.75rem; padding: 0.25rem 0 0.75rem; }
  .sp-cover { width: 3.5rem; height: 3.5rem; border-radius: 0.6rem; object-fit: cover; flex-shrink: 0; }
  .sp-info { min-width: 0; flex: 1; }
  .sp-title { font-size: 1.05rem; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sp-sub { font-size: 0.8rem; color: rgba(0,0,0,0.55); }
  :global(.dark) .sp-sub { color: rgba(255,255,255,0.55); }
  .sp-actions { display: flex; gap: 0.5rem; padding-bottom: 0.75rem; }
  .sp-btn { flex: 1; display: flex; align-items: center; justify-content: center; gap: 0.4rem; padding: 0.6rem; border-radius: 0.75rem; border: none; background: #7c3aed; color: #fff; font-weight: 600; cursor: pointer; }
  .sp-btn:disabled { opacity: 0.4; cursor: default; }
  .sp-btn svg { width: 1rem; height: 1rem; }
  .sp-list { display: flex; flex-direction: column; max-height: 50dvh; overflow-y: auto; }
  .sp-row { display: flex; align-items: center; gap: 0.6rem; padding: 0.5rem 0.25rem; border: none; border-bottom: 1px solid rgba(0,0,0,0.06); background: transparent; cursor: pointer; text-align: left; color: inherit; width: 100%; }
  :global(.dark) .sp-row { border-bottom-color: rgba(255,255,255,0.06); }
  .sp-index { width: 1.25rem; text-align: center; font-size: 0.75rem; color: rgba(0,0,0,0.6); flex-shrink: 0; }
  :global(.dark) .sp-index { color: rgba(255,255,255,0.45); }
  .sp-row-cover { width: 2.4rem; height: 2.4rem; border-radius: 0.4rem; object-fit: cover; flex-shrink: 0; }
  .sp-row-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
  .sp-row-title { font-size: 0.875rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sp-row-artist { font-size: 0.75rem; color: rgba(0,0,0,0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .sp-row-artist { color: rgba(255,255,255,0.55); }
  .sp-empty { padding: 1rem 0; text-align: center; color: rgba(0,0,0,0.55); font-size: 0.875rem; }
  :global(.dark) .sp-empty { color: rgba(255,255,255,0.55); }

</style>
