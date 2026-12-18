<script lang="ts">
  import { decodeHtml } from "../../lib/text";

  import { onMount } from "svelte";
  import { useLibrary } from "../../storage.svelte";
  import type { TrackT } from "../../player.svelte";
  import { ViewInfo } from "../../store.svelte";
  import { showToast } from "../../lib/toast.svelte";
  import { ShapesSolid } from "flowbite-svelte-icons";
  import ActionSheet from "../../components/ActionSheet.svelte";

  let open = $state(false);
  let searchText = $state("");
  let inputEl: HTMLInputElement | undefined = $state();

  let playlists = $state(
    [] as {
      id: string;
      title: string;
      description: string;
      tracks: TrackT[];
      selected: boolean;
    }[],
  );

  let track = $derived($ViewInfo.select.track ?? {});
  let meta = $derived(track?.meta ?? {});
  let query = $derived(searchText.trim());

  let filteredPlaylists = $derived.by(() => {
    const q = query.toLowerCase();
    if (!q) return playlists;
    return playlists.filter((playlist) =>
      playlist.title.toLowerCase().includes(q),
    );
  });

  let exactMatch = $derived.by(() => {
    const q = query.toLowerCase();
    if (!q) return false;
    return playlists.some((playlist) => playlist.title.toLowerCase() === q);
  });

  let canCreate = $derived(query !== "" && !exactMatch);

  onMount(() => {
    const unsub = ViewInfo.subscribe((v) => {
      open = v.sheets.selectPlaylist;
    });
    return unsub;
  });

  onMount(() => {
    const trackId = track?.meta?.id;
    playlists = useLibrary.playlist.getAll().map((playlist) => ({
      id: playlist.id,
      title: playlist.title,
      description: playlist.description,
      tracks: playlist.tracks,
      selected:
        !!trackId &&
        playlist.tracks.some((item) => item?.meta?.id == trackId),
    }));
  });

  $effect(() => {
    if (!open && $ViewInfo.sheets.selectPlaylist) {
      $ViewInfo.sheets.selectPlaylist = false;
      $ViewInfo.sheets.actions = false;
    }
  });

  const buzz = () => {
    try {
      navigator.vibrate?.(8);
    } catch {}
  };

  const countLabel = (n: number) => (n === 1 ? "1 song" : `${n} songs`);

  const toggle = (playlist: (typeof playlists)[number]) => {
    if (!track?.meta?.id) return;
    if (playlist.selected) {
      playlist.selected = false;
      playlist.tracks = playlist.tracks.filter(
        (item) => item?.meta?.id != track?.meta?.id,
      );
      useLibrary.playlist.remove(playlist.id, track.meta.id);
      showToast("Removed from", playlist.title, 1500, "check");
    } else {
      playlist.selected = true;
      playlist.tracks = [...playlist.tracks, track];
      useLibrary.playlist.add(playlist.id, track);
      showToast("Added to", playlist.title, 1500, "check");
    }
    buzz();
  };

  const handleNew = () => {
    if (!canCreate || !track?.meta?.id) {
      showToast("Type a playlist name", "", 1500, "check");
      inputEl?.focus();
      return;
    }
    const name = query;
    useLibrary.playlist.create(name, "", [track]);
    showToast("Added to", name, 1500, "check");
    buzz();
    open = false;
  };
</script>

<ActionSheet bind:visible={open} id="select-playlist">
  {#snippet body()}
    <div class="sp-wrap">
      <div class="sp-head">
        <div class="sp-song">
          {#if meta.img}
            <img src={meta.img} alt="" class="sp-song-art" />
          {:else}
            <div class="sp-song-art sp-song-art-empty">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
              </svg>
            </div>
          {/if}
          <div class="sp-song-text">
            <span class="sp-overline">Add to playlist</span>
            <p class="sp-song-title">{decodeHtml(meta.title ?? "Song")}</p>
          </div>
        </div>
        <button class="sp-close" aria-label="close" onclick={() => (open = false)}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div class="sp-search">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="sp-search-icon">
          <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-4.35-4.35m0 0A7.5 7.5 0 1 0 6.1 6.1a7.5 7.5 0 0 0 10.55 10.55Z" />
        </svg>
        <input
          bind:this={inputEl}
          bind:value={searchText}
          type="text"
          autocomplete="off"
          spellcheck="false"
          class="sp-search-input"
          placeholder="Search or create playlist"
          aria-label="Search or create playlist"
        />
        {#if searchText}
          <button
            class="sp-search-clear"
            aria-label="clear search"
            onclick={() => {
              searchText = "";
              inputEl?.focus();
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="9" />
              <path stroke-linecap="round" d="m9 9 6 6m0-6-6 6" />
            </svg>
          </button>
        {/if}
      </div>

      <div class="sp-list">
        <button
          class="sp-new"
          class:create={canCreate}
          disabled={!canCreate}
          onclick={handleNew}
        >
          <span class="sp-new-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span class="sp-new-label">
            {#if canCreate}
              Create “{query}”
            {:else if exactMatch}
              Playlist already exists
            {:else}
              New playlist
            {/if}
          </span>
        </button>

        {#each filteredPlaylists as playlist (playlist.id)}
          {@const image = playlist.tracks[0]?.meta?.img}
          <button
            class="sp-item"
            class:selected={playlist.selected}
            aria-pressed={playlist.selected}
            onclick={() => toggle(playlist)}
          >
            {#if image}
              <img src={image} alt="" class="sp-art" loading="lazy" />
            {:else}
              <div class="sp-art sp-art-empty">
                <ShapesSolid class="size-6" />
              </div>
            {/if}
            <div class="sp-item-text">
              <span class="sp-name">{playlist.title}</span>
              <span class="sp-count">{countLabel(playlist.tracks.length)}</span>
            </div>
            <span class="sp-check" class:on={playlist.selected}>
              {#if playlist.selected}
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
                </svg>
              {/if}
            </span>
          </button>
        {:else}
          <p class="sp-empty">
            {#if query}
              No playlists match “{query}”.
            {:else}
              No playlists yet. Type a name to create your first one.
            {/if}
          </p>
        {/each}
      </div>
    </div>
  {/snippet}
</ActionSheet>

<style>
  .sp-wrap { display: flex; flex-direction: column; min-height: 0; height: 100%; padding: 0.15rem 0.85rem 0; color: #000; }
  :global(.dark) .sp-wrap { color: #fff; }
  .sp-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.2rem 0.15rem 0.7rem; flex: none; }
  .sp-song { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
  .sp-song-art { width: 2.6rem; height: 2.6rem; flex: none; border-radius: 0.6rem; object-fit: cover; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16); }
  .sp-song-art-empty { display: grid; place-items: center; background: linear-gradient(135deg, #7c3aed, #a78bfa); color: #fff; }
  .sp-song-art-empty svg { width: 1.25rem; height: 1.25rem; }
  .sp-song-text { min-width: 0; display: flex; flex-direction: column; gap: 0.1rem; }
  .sp-overline { font-size: 0.66rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #7c3aed; }
  :global(.dark) .sp-overline { color: #a78bfa; }
  .sp-song-title { font-size: 1rem; font-weight: 700; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sp-close { flex: none; width: 2.35rem; height: 2.35rem; display: grid; place-items: center; border-radius: 999px; border: none; background: rgba(0, 0, 0, 0.06); color: rgba(0, 0, 0, 0.7); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color 150ms, transform 150ms; }
  .sp-close svg { width: 1.1rem; height: 1.1rem; }
  .sp-close:active { background: rgba(0, 0, 0, 0.12); transform: scale(0.94); }
  :global(.dark) .sp-close { background: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.8); }
  :global(.dark) .sp-close:active { background: rgba(255, 255, 255, 0.16); }
  .sp-search { flex: none; display: flex; align-items: center; gap: 0.55rem; height: 3rem; padding: 0 0.8rem; margin-bottom: 0.65rem; border-radius: 1rem; background: rgba(0, 0, 0, 0.06); border: 1.5px solid transparent; transition: border-color 150ms, background-color 150ms; }
  .sp-search:focus-within { border-color: #7c3aed; background: rgba(124, 58, 237, 0.06); }
  :global(.dark) .sp-search { background: rgba(255, 255, 255, 0.08); }
  :global(.dark) .sp-search:focus-within { border-color: #7c3aed; background: rgba(139, 92, 246, 0.12); }
  .sp-search-icon { width: 1.15rem; height: 1.15rem; flex: none; color: rgba(0, 0, 0, 0.45); }
  :global(.dark) .sp-search-icon { color: rgba(255, 255, 255, 0.5); }
  .sp-search-input { flex: 1; min-width: 0; height: 100%; border: none; outline: none; box-shadow: none; border-radius: 0; padding: 0; background: transparent; font-size: 16px; color: #000; }
  :global(.dark) .sp-search-input { color: #fff; }
  .sp-search-input::placeholder { color: rgba(0, 0, 0, 0.45); }
  :global(.dark) .sp-search-input::placeholder { color: rgba(255, 255, 255, 0.45); }
  .sp-search-clear { flex: none; width: 1.6rem; height: 1.6rem; padding: 0; display: grid; place-items: center; border: none; background: transparent; color: rgba(0, 0, 0, 0.45); cursor: pointer; }
  .sp-search-clear svg { width: 1.15rem; height: 1.15rem; }
  :global(.dark) .sp-search-clear { color: rgba(255, 255, 255, 0.5); }
  .sp-list { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 0.35rem; overflow-y: auto; overflow-x: hidden; padding-bottom: 0.35rem; }
  .sp-new { width: 100%; min-height: 3.2rem; flex: none; display: flex; align-items: center; gap: 0.8rem; padding: 0.45rem 0.6rem; border: none; border-radius: 1rem; background: rgba(124, 58, 237, 0.1); color: #7c3aed; cursor: pointer; text-align: left; -webkit-tap-highlight-color: transparent; transition: background-color 150ms, transform 150ms; }
  .sp-new:active { background: rgba(124, 58, 237, 0.18); transform: scale(0.985); }
  .sp-new:disabled { opacity: 0.5; cursor: default; }
  :global(.dark) .sp-new { background: rgba(139, 92, 246, 0.16); color: #b69cff; }
  :global(.dark) .sp-new:active { background: rgba(139, 92, 246, 0.24); }
  .sp-new-icon { width: 2.1rem; height: 2.1rem; flex: none; display: grid; place-items: center; border-radius: 999px; background: #7c3aed; color: #fff; }
  .sp-new-icon svg { width: 1.05rem; height: 1.05rem; }
  :global(.dark) .sp-new-icon { background: #7c3aed; }
  .sp-new-label { flex: 1; min-width: 0; font-size: 0.95rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sp-item { width: 100%; min-height: 4rem; flex: none; display: flex; align-items: center; gap: 0.8rem; padding: 0.45rem 0.6rem; border: none; border-radius: 1rem; background: transparent; color: inherit; cursor: pointer; text-align: left; -webkit-tap-highlight-color: transparent; transition: background-color 160ms, transform 150ms; }
  .sp-item:active { background: rgba(0, 0, 0, 0.05); transform: scale(0.985); }
  :global(.dark) .sp-item:active { background: rgba(255, 255, 255, 0.07); }
  .sp-item.selected { background: rgba(124, 58, 237, 0.09); }
  :global(.dark) .sp-item.selected { background: rgba(139, 92, 246, 0.15); }
  .sp-item.selected:active { background: rgba(124, 58, 237, 0.15); }
  .sp-art { width: 2.9rem; height: 2.9rem; flex: none; border-radius: 0.65rem; object-fit: cover; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.14); }
  .sp-art-empty { display: grid; place-items: center; background: linear-gradient(135deg, #e4e4e7, #d4d4d8); color: rgba(0, 0, 0, 0.45); }
  :global(.dark) .sp-art-empty { background: linear-gradient(135deg, #3f3f46, #27272a); color: rgba(255, 255, 255, 0.5); }
  .sp-item-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.12rem; }
  .sp-name { font-size: 0.98rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sp-count { font-size: 0.78rem; color: rgba(0, 0, 0, 0.5); }
  :global(.dark) .sp-count { color: rgba(255, 255, 255, 0.5); }
  .sp-check { width: 1.7rem; height: 1.7rem; flex: none; display: grid; place-items: center; border-radius: 999px; border: 2px solid rgba(0, 0, 0, 0.2); color: transparent; transition: background-color 150ms, border-color 150ms; }
  .sp-check svg { width: 0.95rem; height: 0.95rem; }
  :global(.dark) .sp-check { border-color: rgba(255, 255, 255, 0.3); }
  .sp-check.on { background: #7c3aed; border-color: #7c3aed; color: #fff; animation: check-pop 220ms cubic-bezier(0.22, 1, 0.36, 1); }
  :global(.dark) .sp-check.on { background: #7c3aed; border-color: #7c3aed; }
  @keyframes check-pop {
    0% { transform: scale(0.65); }
    60% { transform: scale(1.12); }
    100% { transform: scale(1); }
  }
  .sp-empty { padding: 1.25rem 0.5rem; text-align: center; font-size: 0.9rem; color: rgba(0, 0, 0, 0.5); }
  :global(.dark) .sp-empty { color: rgba(255, 255, 255, 0.5); }
</style>
