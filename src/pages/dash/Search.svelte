<script lang="ts">
  import { fade, fly } from "svelte/transition";

  import Track from "../../lib/Track.svelte";
  import { JioSaavnSource } from "../../source.svelte";
  import { usePlayer } from "../../player.svelte";
  import { TabEnum, ViewInfo } from "../../store.svelte";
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
      if (!resp) return;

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
      onkeyup={(e: KeyboardEvent) => {
        const target = e.target as HTMLInputElement;
        if (e.key == "Enter") {
          target.blur();
          return;
        }

        target.value = target.value.replace(/[^a-zA-Z0-9 '-]/g, "");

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
  </div>
</div>
<div class="search-results {searchRes.loading ? 'loading' : ''}" style="display: {$ViewInfo.tab == TabEnum.search ? 'block' : 'none'};" transition:fade={{ duration: 1000 }}>
  {#if searchRes.songs}
    <div class="results-header">
      <ul class="kind-toggle">
        {#each [{ name: "songs", value: "track" }, { name: "playlists", value: "playlist" }] as item}
          <button
            onclick={() => (searchOpts.kind = item.value as "track" | "playlist")}
            class="kind-btn {searchOpts.kind == item.value ? 'active' : ''}">{item.name}</button
          >
        {/each}
      </ul>
    </div>
    {#if searchOpts.kind == "playlist" && searchRes.playlists}
      {#each searchRes.playlists.results || [] as playlist (playlist.id)}
        <Track
          track={playlist}
          onPlay={async () => {
            const data: { list: typeof searchRes.songs.results } = await JioSaavnSource.helpers.fetchPlaylist(playlist.id);

            data.list.forEach(async (track, ti) => {
              const mediaURLs = await JioSaavnSource.getDownloadableURLs(track);

              if (mediaURLs.length == 0) {
                console.error("no media url found for track");
                return;
              }
              const highestQURL = mediaURLs.at(-1)?.url;
              track.image = track.image
                .replace("http://", "https://")
                .replace("150x150", "500x500");

              switch (ti) {
                case 0:
                  usePlayer.playback.play(
                    {
                      id: track.id,
                      title: track.title,
                      img: track.image,
                      artist:
                        track.more_info.artistMap.primary_artists[0].name || "",
                      album: track.more_info.album || "",
                      colors: { primary: "#7008e7", secondary: "#7008e7" },
                    },
                    highestQURL,
                  );
                  break;

                default:
                  await usePlayer.playback.appendQueue(
                    {
                      id: track.id,
                      title: track.title,
                      img: track.image,
                      artist:
                        track.more_info.artistMap.primary_artists[0].name || "",
                      album: track.more_info.album || "",
                    },
                    highestQURL,
                  );
              }
            });
          }}
        />
      {/each}
    {:else if searchOpts.kind == "track"}
      {#each searchRes.songs.results || [] as track, ti (track.id)}
        {#await JioSaavnSource.helpers.toTrackT(track)}
          <div class="skeleton-row" style="animation-delay: {ti * 50}ms;" role="button"></div>
        {:then compactTrack}
          <Track
            {track}
            chips={[
              track.language,
              formatDuration((track as any).duration),
            ]}
            playing={usePlayer.info.meta.id == track.id}
            onPlay={async () => {
              usePlayer.playback.play(compactTrack.meta, compactTrack.url);
            }}
            onMoreActions={() => {
              $ViewInfo.sheets.actions = true;
              $ViewInfo.select.track = {
                ...compactTrack,
                perma_url: track.perma_url,
              };
            }}
            onQueue={async () => {
              await usePlayer.playback.appendQueue(
                compactTrack.meta,
                compactTrack.url,
              );
              showToast(`<i>${compactTrack.meta.title}</i><br/>added to queue`);
            }}
          />
        {/await}
      {/each}
    {/if}
  {:else}
    <div class="empty-state">
      <h1 class="empty-title">🎶 Search for Music!</h1>
      <p class="empty-text">
        Find for your favorite songs, playlists, artists and more!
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
  :global(.dark) .search-icon.loading { color: #8b5cf6; }
  .search-input { background: transparent; border: none; outline: none; box-shadow: none; border-radius: 0.375rem; padding: 0; height: 100%; color: #000; text-align: left; }
  :global(.dark) .search-input { color: #fff; }
  .search-input.w90 { width: 90%; }
  .search-input.w95 { width: 95%; }
  .search-input::placeholder { color: rgba(0,0,0,0.5); }
  :global(.dark) .search-input::placeholder { color: rgba(255,255,255,0.5); }
  .clear-btn { padding: 0; margin: 0; height: 75%; max-width: 5%; background: transparent; border: none; cursor: pointer; }
  .clear-icon { height: 1.3em; color: #71717a; }
  .search-results { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; max-height: calc(100dvh - 26dvh); height: calc(100dvh - 26dvh); overflow-y: auto; padding-bottom: 1rem; border-radius: 0.75rem 0.75rem 0 0; width: 100%; }
  .search-results.loading { animation: pulse 1s infinite; }
  .results-header { padding: 0.25rem 0.5rem; display: flex; flex-direction: column; align-items: flex-end; width: 100%; }
  .kind-toggle { display: flex; gap: 0.15rem; padding: 0.15rem; border-radius: 999px; background: rgba(0,0,0,0.06); }
  :global(.dark) .kind-toggle { background: rgba(255,255,255,0.08); }
  .kind-btn { padding: 0 0.75rem; font-size: 0.75rem; font-weight: 600; height: 1.85rem; border-radius: 999px; border: none; background: transparent; cursor: pointer; color: rgba(0,0,0,0.65); }
  :global(.dark) .kind-btn { color: rgba(255,255,255,0.65); }
  .kind-btn.active { background: #7c3aed; color: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
  :global(.dark) .kind-btn.active { background: #8b5cf6; color: #fff; }
  .skeleton-row { width: 100%; height: calc(var(--spacing, 0.25rem) * 18); padding-left: 0.375rem; color: #000; overflow: hidden; display: flex; flex-direction: row; border-top: 1px solid rgba(0,0,0,0.05); background: linear-gradient(to right, #52525b, #71717a); animation: pulse 1s infinite; }
  :global(.dark) .skeleton-row { color: #fff; border-top-color: rgba(255,255,255,0.05); background: linear-gradient(to right, #27272a, #3f3f46); }
  .empty-state { padding: 0 0.5rem; }
  .empty-title { color: #000; font-weight: 600; text-align: center; margin-top: 1em; margin-bottom: 0.5rem; font-size: 1.25rem; border-bottom: 1px solid rgba(0,0,0,0.1); }
  :global(.dark) .empty-title { color: #fff; border-bottom-color: rgba(255,255,255,0.1); }
  .empty-text { color: rgba(0,0,0,0.8); font-size: 0.875rem; }
  :global(.dark) .empty-text { color: rgba(255,255,255,0.8); }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
</style>
