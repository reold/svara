<script lang="ts">
  import { decodeHtml } from "../../lib/text";

  import { fade, fly } from "svelte/transition";
  import JamEntry from "../JAMEntry.svelte";

  import { flushSync, onMount } from "svelte";
  import { usePlayer } from "../../player.svelte";
  import SelectPlaylist from "./SelectPlaylist.svelte";
  import TrackActions from "./TrackActions.svelte";
  import Queue from "./Queue.svelte";

  import { ViewInfo, TabEnum } from "../../store.svelte";
  import { useLibrary, config } from "../../storage.svelte";
  import { hasOpenModal } from "../../App.svelte";
  import { stringHelpers } from "../../utils.svelte";
  import Lyrics from "./Lyrics.svelte";
  import Navbar from "./Navbar.svelte";

  let { jamInfo = { create: true } } = $props();

  let tailTab = $state("lyrics");
  let lyricsImmersive = $state(false);
  let trackScrolled = $state(false);
  let loadingShared = $state(false);
  let trackViewEl: HTMLDivElement | undefined = $state();
  let previousTrackFocus: HTMLElement | null = $state(null);
  let liked = $derived.by(() => {
    void $config;
    return useLibrary.liked.isLiked(usePlayer.info.meta.id);
  });

  $effect(() => {
    if (!$ViewInfo.sheets.track) lyricsImmersive = false;
  });

  let trackWasOpen = false;
  $effect(() => {
    const open = $ViewInfo.sheets.track;
    if (open === trackWasOpen) return;
    trackWasOpen = open;
    trackScrolled = false;
    if (open) {
      previousTrackFocus = (document.activeElement as HTMLElement) ?? null;
      setTimeout(() => trackViewEl?.focus({ preventScroll: true }), 0);
    } else if (previousTrackFocus) {
      previousTrackFocus.focus({ preventScroll: true });
      previousTrackFocus = null;
    }
  });

  let initializing = $state(true);

  $effect(() => {
    if (initializing || loadingShared) return;
    const tab = $ViewInfo.tab;
    const trackOpen = $ViewInfo.sheets.track;
    let hash = "#dash";
    if (trackOpen) {
      const id = usePlayer?.info?.meta?.id;
      if (id) hash = "#dash/track/" + encodeURIComponent(id);
      else hash = "#dash/" + tab;
    } else {
      hash = "#dash/" + tab;
    }
    if (window.location.hash !== hash) {
      history.replaceState(null, "", hash);
    }
  });

  let dragProg = $state({
    initial: 0,
    current: 0,
    is: false,
    startX: 0,
    clientWidth: 0,
  });

  onMount(async () => {
    const parts = window.location.hash.slice(1).split("/");
    if (parts[0] === "dash" && parts[1] === "track" && parts[2]) {
      loadingShared = true;
      const id = decodeURIComponent(parts[2]);
      await openSharedTrack(id);
      loadingShared = false;
      initializing = false;
      switchView(TabEnum.search);
      return;
    }
    const tabFromHash =
      parts[0] === "dash" && parts[1] ? parts[1] : TabEnum.search;
    const valid = Object.values(TabEnum).includes(tabFromHash as TabEnum)
      ? (tabFromHash as TabEnum)
      : TabEnum.search;
    initializing = false;
    switchView(valid);
  });

  // $effect(() => console.log(JSON.stringify(selection)));
  const switchView = async (name: TabEnum) => {
    if (!(name in tab.views)) return;

    if (!tab.views[name].component) {
      tab.loading = true;
      try {
        tab.views[name].component = await tab.views[name].loader();
      } finally {
        tab.loading = false;
      }
    }

    $ViewInfo.tab = name;
  };

  let supportsViewTransition = $state(false);
  onMount(() => {
    supportsViewTransition = typeof document.startViewTransition === "function";
  });

  const openSharedTrack = async (id: string) => {
    try {
      const { JioSaavnSource } = await import("../../source.svelte");
      const data = await JioSaavnSource.helpers.fetchSong(id);
      const raw = data?.[id];
      if (!raw) return;
      const pseudoTrack = {
        id: raw.id,
        title: raw.song,
        image: raw.image,
        more_info: {
          encrypted_media_url: raw.encrypted_media_url,
          artistMap: { primary_artists: [{ name: raw.primary_artists }] },
          album: raw.album,
        },
      };
      const compact = await JioSaavnSource.helpers.toTrackT(pseudoTrack);
      if (compact) {
        // Restored from a hash deep-link: load the track and open the player
        // paused instead of attempting autoplay on reload.
        await usePlayer.playback.play(compact.meta, compact.url, true, false);
        $ViewInfo.sheets.track = true;
      }
    } catch (e) {
      console.error("openSharedTrack failed", e);
    }
  };

  let tab = $state({
    loading: false,
    views: {
      [TabEnum.search]: {
        loader: () => import("./Search.svelte"),
        path: {
          default: `<path stroke-linecap="round" stroke-linejoin="round" d="m15.75 15.75-2.489-2.489m0 0a3.375 3.375 0 1 0-4.773-4.773 3.375 3.375 0 0 0 4.774 4.774ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
`,
          selected: `<path
              d="M8.25 10.875a2.625 2.625 0 1 1 5.25 0 2.625 2.625 0 0 1-5.25 0Z"
            />
            <path
              fill-rule="evenodd"
              d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.125 4.5a4.125 4.125 0 1 0 2.338 7.524l2.007 2.006a.75.75 0 1 0 1.06-1.06l-2.006-2.007a4.125 4.125 0 0 0-3.399-6.463Z"
              clip-rule="evenodd"
            />`,
        },
      },

      [TabEnum.library]: {
        loader: () => import("./Library.svelte"),
        path: {
          default: `
  <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
`,
          selected: `<path
            d="M11.25 4.533A9.707 9.707 0 0 0 6 3a9.735 9.735 0 0 0-3.25.555.75.75 0 0 0-.5.707v14.25a.75.75 0 0 0 1 .707A8.237 8.237 0 0 1 6 18.75c1.995 0 3.823.707 5.25 1.886V4.533ZM12.75 20.636A8.214 8.214 0 0 1 18 18.75c.966 0 1.89.166 2.75.47a.75.75 0 0 0 1-.708V4.262a.75.75 0 0 0-.5-.707A9.735 9.735 0 0 0 18 3a9.707 9.707 0 0 0-5.25 1.533v16.103Z"
          />`,
        },
      },
      [TabEnum.settings]: {
        loader: () => import("./Settings.svelte"),
        path: {
          default: `
  <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
  <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
`,
          selected: `<path
            fill-rule="evenodd"
            d="M11.078 2.25c-.917 0-1.699.663-1.85 1.567L9.05 4.889c-.02.12-.115.26-.297.348a7.493 7.493 0 0 0-.986.57c-.166.115-.334.126-.45.083L6.3 5.508a1.875 1.875 0 0 0-2.282.819l-.922 1.597a1.875 1.875 0 0 0 .432 2.385l.84.692c.095.078.17.229.154.43a7.598 7.598 0 0 0 0 1.139c.015.2-.059.352-.153.43l-.841.692a1.875 1.875 0 0 0-.432 2.385l.922 1.597a1.875 1.875 0 0 0 2.282.818l1.019-.382c.115-.043.283-.031.45.082.312.214.641.405.985.57.182.088.277.228.297.35l.178 1.071c.151.904.933 1.567 1.85 1.567h1.844c.916 0 1.699-.663 1.85-1.567l.178-1.072c.02-.12.114-.26.297-.349.344-.165.673-.356.985-.57.167-.114.335-.125.45-.082l1.02.382a1.875 1.875 0 0 0 2.28-.819l.923-1.597a1.875 1.875 0 0 0-.432-2.385l-.84-.692c-.095-.078-.17-.229-.154-.43a7.614 7.614 0 0 0 0-1.139c-.016-.2.059-.352.153-.43l.84-.692c.708-.582.891-1.59.433-2.385l-.922-1.597a1.875 1.875 0 0 0-2.282-.818l-1.02.382c-.114.043-.282.031-.449-.083a7.49 7.49 0 0 0-.985-.57c-.183-.087-.277-.227-.297-.348l-.179-1.072a1.875 1.875 0 0 0-1.85-1.567h-1.843ZM12 15.75a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Z"
            clip-rule="evenodd"
          />`,
        },
      },
    } as {
      [key: string]: {
        loader: () => any;
        path: { default: string; selected: string };
        component?: any;
      };
    },
  });

  onMount(() => {
    const now = Date.now();
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("cache-search-")) {
        const value = JSON.parse(localStorage.getItem(key) as string);
        if (value.expiry < now) {
          localStorage.removeItem(key);
        }
      }
    });
  });
</script>

<svelte:head>
  <meta name="theme-color" content="#000" />
  <title>{stringHelpers.capitalize($ViewInfo.tab)} - Svara</title>
</svelte:head>
<div class="dash-root">
  <!-- {#await tab.views[$ViewInfo.tab].component()} -->
  {#each Object.keys(tab.views) as viewItem}
    {#if tab.views[viewItem].component}
      {@const Component = tab.views[viewItem].component}
      <Component.default />
    {/if}
  {/each}

  {#if tab.loading}
    <div
      class="loading-overlay"
      transition:fade={{ duration: 150, delay: 100 }}
    >
      <h1 class="loading-title">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          class="loading-spinner"
          style="animation-duration: 750ms;"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
          />
        </svg>Loading...
      </h1>
      <p
        class="loading-sub"
      >
        Svara loads pages on-demand, so you only get what you need
      </p>
    </div>
  {/if}
  <!-- {:then Component}
    <Component.default />
  {/await} -->
  <!-- bottom transition gradient -->
  <div
    class="bottom-gradient"
  ></div>
  <div
    transition:fly={{ duration: 250, y: 100 }}
    class="bottom-bar"
  >
    {#if usePlayer.info.init}
      <div
        class="miniplayer"
      >
        <div
          class="progress-track"
          transition:fade={{ duration: 250 }}
        >
          {#if usePlayer.info.fetch != 0}
            <div
              class="progress-fetch"
              style="width: {usePlayer.info.fetch}%;"
            ></div>
          {/if}
          <div
            class="progress-played"
            style="width: {(usePlayer.info.t / usePlayer.info.dur) * 100}%;"
          ></div>
        </div>

        {#if !$ViewInfo.sheets.track}
          <img
            src={usePlayer.info.meta.img}
            alt=""
            id="player-thumbnail"
            class="player-thumb"
            style="view-transition-name: player-thumbnail;"
          />
        {/if}
        <div class="title-grid">
          {#if !$ViewInfo.sheets.track}
            <button
              class="title-btn"
              onclick={() => {
                if (!document.startViewTransition)
                  $ViewInfo.sheets.track = true;
                else
                  document.startViewTransition(
                    () => {
                      flushSync(() => {
                        $ViewInfo.sheets.track = true;
                      });
                    }
                  );
              }}
            >
              <p
                class="player-title"
                style="view-transition-name: player-title;"
              >
                {decodeHtml(usePlayer.info.meta.title)}
                <span
                  class="player-artist"
                  style="view-transition-name: player-artist"
                  >{decodeHtml(usePlayer.info.meta.artist)}</span
                >
              </p></button
            >
          {/if}

          <button
            class="ctrl-btn"
            aria-label={usePlayer.info.playing ? "pause" : "play"}
            onclick={() => {
              if (usePlayer.info.playing) usePlayer.playback.pause();
              else usePlayer.playback.resume();
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="ctrl-icon"
            >
              {#if usePlayer.info.playing}
                <path
                  transition:fade={{ duration: 150 }}
                  fill-rule="evenodd"
                  d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z"
                  clip-rule="evenodd"
                />
              {:else}
                <path
                  transition:fade={{ duration: 150 }}
                  fill-rule="evenodd"
                  d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z"
                  clip-rule="evenodd"
                />
              {/if}
            </svg></button
          >
          <button
            class="ctrl-btn {usePlayer.info.queue.length - 1 <= usePlayer.info.qi ? 'disabled' : ''}"
            disabled={usePlayer.info.queue.length - 1 <= usePlayer.info.qi}
            onclick={() => {
              usePlayer.playback.next();
            }}
            aria-label="next song"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="ctrl-icon"
            >
              <path
                fill-rule="evenodd"
                d="M16.28 11.47a.75.75 0 0 1 0 1.06l-7.5 7.5a.75.75 0 0 1-1.06-1.06L14.69 12 7.72 5.03a.75.75 0 0 1 1.06-1.06l7.5 7.5Z"
                clip-rule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>
    {/if}

    <!-- bottom navbar -->
    <Navbar {tab} {switchView} />
  </div>
      {#if $ViewInfo.sheets.track}
    <div
      bind:this={trackViewEl}
      role="dialog"
      aria-modal="true"
      aria-labelledby="track-view-title"
      tabindex="-1"
      onkeydown={(e) => {
        if (e.key === "Escape" && !lyricsImmersive && !hasOpenModal()) {
          e.preventDefault();
          $ViewInfo.sheets.track = false;
        }
      }}
      class="track-view"
      class:vt-fallback={!supportsViewTransition}
      class:fading={usePlayer.info.colorFade}
    >
      <div class="track-bg layer-old" style="background-color: {usePlayer.info.prevColors.secondary}92;"></div>
      <div class="track-bg layer-new" style="background-color: {usePlayer.info.meta.colors.secondary}92;"></div>
      <!-- bg-white/85 dark:bg-zinc-900/85 -->
      <div
        class="track-view-inner"
        class:lyrics-tail={tailTab === "lyrics"}
        onscroll={(e) => {
          trackScrolled = e.currentTarget.scrollTop > 4;
        }}
      >
        <div class="track-view-top-scrim" class:visible={trackScrolled} aria-hidden="true"></div>
        <div class="track-view-top">
          <button
            onclick={() => ($ViewInfo.sheets.track = false)}
            aria-label="close player"
            class="icon-btn glass"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="header-icon">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
            </svg>
          </button>
          <div class="top-actions">
            <button
              onclick={async () => {
                const { useLibrary } = await import("../../storage.svelte");
                const current =
                  usePlayer.info.queue[usePlayer.info.qi] ?? {
                    meta: usePlayer.info.meta,
                    url: "",
                  };
                const result = useLibrary.liked.toggle(current as any);
                const { showToast } = await import("../../lib/toast.svelte");
                showToast(
                  result ? "Liked" : "Removed like",
                  result ? usePlayer.info.meta.title : "",
                  1500,
                  "check",
                );
              }}
              aria-label={liked ? "unlike song" : "like song"}
              aria-pressed={liked}
              class="icon-btn glass {liked ? 'liked' : ''}"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill={liked ? 'currentColor' : 'none'}
                stroke="currentColor"
                stroke-width={liked ? 0 : 2}
                class="header-icon"
              >
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </button>
            <button
              onclick={() => {
                $ViewInfo.select.track =
                  usePlayer.info.queue[usePlayer.info.qi] ?? {
                    meta: usePlayer.info.meta,
                    url: "",
                  };
                $ViewInfo.sheets.actions = true;
              }}
              aria-label="more options"
              class="icon-btn glass"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="header-icon">
                <path fill-rule="evenodd" d="M10.5 6a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0Zm0 6a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0Zm0 6a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0Z" clip-rule="evenodd" />
              </svg>
            </button>
          </div>
        </div>

        <div
          class="track-thumb-wrap"
        >
          <img
            style="view-transition-name: player-thumbnail;"
            src={usePlayer.info.meta.img}
            alt=""
            class="track-thumb"
          />
        </div>
        <div class="track-info">
          <h1 id="track-view-title" class="track-title" style="view-transition-name: player-title">
            {decodeHtml(usePlayer.info.meta.title)}
          </h1>
          <p class="track-artist" style="view-transition-name: player-artist">
            {decodeHtml(usePlayer.info.meta.artist)}
          </p>
          <div class="track-meta">
            {#if usePlayer.info.meta.album}
              <span class="meta-chip">{decodeHtml(usePlayer.info.meta.album)}</span>
            {/if}
            {#if usePlayer.info.queue.length > 0}
              <span class="meta-text">
                Track {usePlayer.info.qi + 1} of {usePlayer.info.queue.length}
              </span>
            {/if}
          </div>
        </div>

        <div style="margin-top: 3rem;">
          <div
            class="seek-wrap-inner"
            onpointerdown={(e) => {
              dragProg.is = true;
              dragProg.startX = e.clientX;
              dragProg.initial = usePlayer.info.t / usePlayer.info.dur;
            }}
            onpointermove={(e) => {
              if (!dragProg.is) return;

              const dx = e.clientX - dragProg.startX;
              dragProg.current = Math.min(
                Math.max(dragProg.initial + dx / dragProg.clientWidth, 0),
                1
              );
            }}
            onpointerup={(e) => {
              dragProg.is = false;
              usePlayer.playback.seekTo(dragProg.current * usePlayer.info.dur);
            }}
            role="slider"
            aria-label="seek"
            aria-valuemin={0}
            aria-valuemax={usePlayer.info.dur || 0}
            aria-valuenow={usePlayer.info.t || 0}
            tabindex="0"
            onkeydown={(e) => {
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                usePlayer.playback.seekTo(Math.min(usePlayer.info.t + 5, usePlayer.info.dur));
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                usePlayer.playback.seekTo(Math.max(usePlayer.info.t - 5, 0));
              }
            }}
          >
            <div
              class="seek-bar {dragProg.is ? 'seek-active' : ''}"
              bind:clientWidth={dragProg.clientWidth}
            >
              {#if usePlayer.info.fetch != 0}
                <div
                  class="progress-fetch"
                  style="width: {usePlayer.info.fetch}%;"
                ></div>
              {/if}
              <div
                class="played-fill"
                style="width: {dragProg.is
                  ? dragProg.current * 100
                  : (usePlayer.info.t / usePlayer.info.dur) * 100}%;"
              ></div>
            </div>
          </div>

          <div class="time-row">
            <p>
              {new Date(
                dragProg.is
                  ? dragProg.current * usePlayer.info.dur * 1000
                  : usePlayer.info.t * 1000
              )
                .toISOString()
                .slice(14, 19)}
            </p>
            <p>
              {new Date(usePlayer.info.dur * 1000).toISOString().slice(14, 19)}
            </p>
          </div>
        </div>
        <div class="controls-row">
          <!-- shuffle -->
          <button
            class="ctrl-btn-sm {usePlayer.info.controls.shuffle ? 'active' : ''}"
            aria-label="shuffle"
            aria-pressed={usePlayer.info.controls.shuffle}
            onclick={() => {
              usePlayer.info.controls.shuffle =
                !usePlayer.info.controls.shuffle;
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.75"
              stroke="currentColor"
              class="ctrl-icon"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
              />
            </svg>
          </button>

          <!-- previous -->
          <button
            class="ctrl-btn-md {usePlayer.info.qi < 1 ? 'disabled' : ''}"
            aria-label="previous song"
            disabled={usePlayer.info.qi < 1}
            onclick={() => {
              usePlayer.playback.previous();
            }}
          >
            <!-- disabled={usePlayer.info.queue.length - 1 <= usePlayer.info.qi} -->
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="ctrl-icon"
            >
              <path
                fill-rule="evenodd"
                d="M7.72 12.53a.75.75 0 0 1 0-1.06l7.5-7.5a.75.75 0 1 1 1.06 1.06L9.31 12l6.97 6.97a.75.75 0 1 1-1.06 1.06l-7.5-7.5Z"
                clip-rule="evenodd"
              />
            </svg>
          </button>
          <!-- pause/play -->
          <button
            class="ctrl-btn-lg"
            aria-label={usePlayer.info.playing ? "pause" : "play"}
            onclick={() => {
              if (usePlayer.info.playing) usePlayer.playback.pause();
              else usePlayer.playback.resume();
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="ctrl-icon"
            >
              {#if usePlayer.info.playing}
                <path
                  transition:fade={{ duration: 150 }}
                  fill-rule="evenodd"
                  d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z"
                  clip-rule="evenodd"
                />
              {:else}
                <path
                  transition:fade={{ duration: 150 }}
                  fill-rule="evenodd"
                  d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z"
                  clip-rule="evenodd"
                />
              {/if}
            </svg></button
          >
          <!-- next -->
          <button
            class="ctrl-btn-md {usePlayer.info.queue.length - 1 <= usePlayer.info.qi ? 'disabled' : ''}"
            aria-label="next song"
            disabled={usePlayer.info.queue.length - 1 <= usePlayer.info.qi}
            onclick={() => {
              usePlayer.playback.next();
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              class="ctrl-icon"
            >
              <path
                fill-rule="evenodd"
                d="M16.28 11.47a.75.75 0 0 1 0 1.06l-7.5 7.5a.75.75 0 0 1-1.06-1.06L14.69 12 7.72 5.03a.75.75 0 0 1 1.06-1.06l7.5 7.5Z"
                clip-rule="evenodd"
              />
            </svg>
          </button>
          <!-- loop -->
          <button
            class="ctrl-btn-sm {usePlayer.info.controls.loop ? 'active' : ''}"
            aria-label="loop"
            aria-pressed={usePlayer.info.controls.loop}
            onclick={() => {
              usePlayer.info.controls.loop = !usePlayer.info.controls.loop;
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              class="ctrl-icon"
              viewBox="0 0 24 24"
              stroke-width="1.75"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 0 0-3.7-3.7 48.678 48.678 0 0 0-7.324 0 4.006 4.006 0 0 0-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3-3-3m-12 3c0 1.232.046 2.453.138 3.662a4.006 4.006 0 0 0 3.7 3.7 48.656 48.656 0 0 0 7.324 0 4.006 4.006 0 0 0 3.7-3.7c.017-.22.032-.441.046-.662M4.5 12l3 3m-3-3-3 3"
              />
            </svg>
          </button>
        </div>

        <div class="tail-tabs">
          <button
            class="tail-tab {tailTab === 'queue' ? 'active' : ''}"
            onclick={() => (tailTab = 'queue')}
          >
            Queue
          </button>
          <button
            class="tail-tab {tailTab === 'lyrics' ? 'active' : ''}"
            onclick={() => (tailTab = 'lyrics')}
          >
            Lyrics
          </button>
        </div>

        <div class="tail-content">
          {#if tailTab === 'queue'}
            <div class="tail-queue">
              {#if usePlayer.info.queue.length === 0}
                <p class="tail-empty">The queue is empty.</p>
              {:else}
                <ul class="tail-q-list">
                  {#each usePlayer.info.queue as track, i (i)}
                    <li class="tail-q-row {i === usePlayer.info.qi ? 'current' : ''}">
                      <span class="tail-q-index">
                        {#if i === usePlayer.info.qi}
                          <span class="tail-q-playing" role="img" aria-label="now playing">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                              <path d="M8 5.14v13.72a.75.75 0 0 0 1.14.64l10.9-6.86a.75.75 0 0 0 0-1.28L9.14 4.5A.75.75 0 0 0 8 5.14Z" />
                            </svg>
                          </span>
                        {:else}
                          {i + 1}
                        {/if}
                      </span>
                      {#if track.meta?.img}
                        <img src={track.meta.img} alt="" class="tail-q-cover" loading="lazy" />
                      {/if}
                      <div class="tail-q-info">
                        <p class="tail-q-name">{decodeHtml(track.meta?.title || 'Unknown')}</p>
                        <p class="tail-q-artist">{decodeHtml(track.meta?.artist || '')}</p>
                      </div>
                      <button
                        class="tail-q-remove"
                        aria-label="remove from queue"
                        onclick={() => usePlayer.playback.removeFromQueue(i)}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                      </button>
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>
          {:else if usePlayer.info.meta.lyrics}
            <Lyrics
              color={usePlayer.info.meta.colors.primary}
              secondary={usePlayer.info.meta.colors.secondary}
              image={usePlayer.info.meta.img}
              content={usePlayer.info.meta.lyrics.content}
              loading={usePlayer.info.lyricsLoading}
              bind:time={usePlayer.info.t}
              handleSeek={(time: number) => {
                usePlayer.info.audioElm.currentTime = time;
              }}
              bind:immersive={lyricsImmersive}
            />
          {:else}
            <p class="tail-empty">No lyrics available.</p>
          {/if}
        </div>
      </div>
    </div>
  {/if}
  <TrackActions />
  <SelectPlaylist />

  <Queue />

  <JamEntry bind:visible={$ViewInfo.sheets.jam} info={jamInfo} />
</div>

<style>
  .dash-root { width: 100%; height: 100dvh; background: #fff; color: #000; position: relative; overflow: hidden; }
  :global(.dark) .dash-root { background: #000; color: #fff; }
  .loading-overlay { backdrop-filter: blur(8px) brightness(0.4); position: absolute; top: 0; left: 0; height: 100%; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .loading-title { font-size: 1.5rem; font-weight: 500; text-align: center; margin-top: 2rem; }
  .loading-spinner { width: 1em; height: 1em; margin-right: 0.5rem; animation: spin 750ms linear infinite; display: inline; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .loading-sub { color: rgba(0,0,0,0.8); text-align: center; font-size: 0.875rem; max-width: 75%; }
  :global(.dark) .loading-sub { color: rgba(255,255,255,0.5); }
  .bottom-gradient { position: absolute; height: 15dvh; bottom: 0; width: 100%; background: linear-gradient(to bottom, transparent, #fff); }
  :global(.dark) .bottom-gradient { background: linear-gradient(to bottom, transparent, #000); }
  .bottom-bar { position: absolute; max-height: 19dvh; width: 100%; bottom: 0; display: flex; flex-direction: column; align-items: center; gap: 1dvh; }
  .miniplayer { height: 4rem; width: 95dvw; max-width: 420px; margin: 0 auto; border: 1px solid rgba(0,0,0,0.08); background: rgba(255,255,255,0.85); border-radius: 0.75rem; backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4); box-shadow: 0 8px 24px rgba(0,0,0,0.14); display: flex; flex-direction: row; align-items: center; gap: 0.6rem; padding: 0 0.75rem; overflow: hidden; position: relative; }
  :global(.dark) .miniplayer { border-color: rgba(255,255,255,0.1); background: rgba(24,24,27,0.86); backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4); box-shadow: 0 8px 24px rgba(0,0,0,0.35); }
  .miniplayer.anim-pause { }
  .progress-track { height: 3px; position: absolute; left: 0; right: 0; bottom: 0; width: 100%; background: rgba(0,0,0,0.08); overflow: hidden; }
  :global(.dark) .progress-track { background: rgba(255,255,255,0.08); }
  .progress-fetch { height: 100%; background: rgba(0,0,0,0.2); position: absolute; }
  :global(.dark) .progress-fetch { background: rgba(255,255,255,0.2); }
  .progress-played { height: 100%; background: #ef4444; position: absolute; z-index: 10; }
  :global(.dark) .progress-played { background: #7f1d1d; }
  .player-thumb { width: 2.75rem; height: 2.75rem; aspect-ratio: 1; border-radius: 0.5rem; object-fit: cover; flex-shrink: 0; }
  .title-grid { flex: 1 1 0; min-width: 0; display: flex; align-items: center; }
  .title-btn { padding: 0; margin: 0; flex: 1 1 0; min-width: 0; text-align: left; background: transparent; border: none; cursor: pointer; touch-action: manipulation; }
  .player-title { font-weight: 600; font-size: 0.95rem; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .player-artist { font-weight: 400; font-size: 0.8rem; color: rgba(0,0,0,0.6); display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .player-artist { color: rgba(255,255,255,0.8); }
  .ctrl-btn { padding: 0; margin: 0; width: 2.25rem; height: 2.25rem; display: grid; place-items: center; background: transparent; border: none; cursor: pointer; flex-shrink: 0; }
  .ctrl-btn.disabled { color: rgba(0,0,0,0.25); }
  :global(.dark) .ctrl-btn.disabled { color: rgba(255,255,255,0.25); }
  .ctrl-btn:not(.disabled) { color: #fff; font-weight: 700; }
  .ctrl-icon { width: 1.5rem; height: 1.5rem; margin: 0; }
  .track-view { position: fixed; inset: 0; width: 100%; height: 100dvh; background: #fff; overflow: hidden; z-index: 50; }
  .track-view.vt-fallback { animation: trackEnter 420ms cubic-bezier(0.22, 1, 0.36, 1); }
  @keyframes trackEnter { from { transform: translateY(100%); } to { transform: translateY(0); } }
  .track-bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; }
  .track-view-inner { position: relative; z-index: 1; }
  .layer-old { opacity: 0; }
  .layer-new { opacity: 1; }
  .track-view.fading .layer-old { animation: trackFadeOut 4s ease forwards; }
  .track-view.fading .layer-new { animation: trackFadeIn 4s ease forwards; }
  @keyframes trackFadeOut { from { opacity: 1; } to { opacity: 0; } }
  @keyframes trackFadeIn { from { opacity: 0; } to { opacity: 1; } }
  :global(.dark) .track-view { background: #000; }
  .track-view-inner { width: 100%; height: 100%; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; display: flex; flex-direction: column; align-items: center; position: relative; padding-bottom: 1.5rem; box-sizing: border-box; }
  .track-view-inner.lyrics-tail { padding-bottom: 0; }
  .track-view-inner > * { flex-shrink: 0; }
  .track-view-top-scrim { position: fixed; top: 0; left: 0; right: 0; height: 8rem; z-index: 10; pointer-events: none; background: linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.58) 38%, rgba(255,255,255,0.12) 74%, rgba(255,255,255,0) 100%); opacity: 0; transition: opacity 220ms ease; }
  .track-view-top-scrim.visible { opacity: 1; }
  :global(.dark) .track-view-top-scrim { background: linear-gradient(180deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.56) 38%, rgba(0,0,0,0.12) 74%, rgba(0,0,0,0) 100%); }
  .track-view-top { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); width: 100%; max-width: 560px; box-sizing: border-box; display: flex; flex-direction: row; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; z-index: 20; pointer-events: none; }
  .top-actions { display: flex; gap: 0.5rem; }
  .icon-btn { padding: 0; margin: 0; background: transparent; border: none; cursor: pointer; pointer-events: auto; }
  .icon-btn.glass { width: 2.5rem; height: 2.5rem; display: grid; place-items: center; border-radius: 999px; color: #111; background: rgba(255,255,255,0.45); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); box-shadow: 0 1px 4px rgba(0,0,0,0.12); }
  .icon-btn.glass.liked { color: #ef4444; }
  :global(.dark) .icon-btn.glass { color: #fff; background: rgba(255,255,255,0.14); }
  :global(.dark) .icon-btn.glass.liked { color: #ef4444; }
  .header-icon { width: 1.35rem; height: 1.35rem; }
  .track-thumb-wrap { width: min(78dvw, 460px); max-width: 460px; max-height: 42dvh; aspect-ratio: 1; border-radius: 1rem; margin-top: max(8dvh, calc(env(safe-area-inset-top) + 5.5rem)); overflow: hidden; display: flex; align-items: center; justify-content: center; box-shadow: 0 12px 40px rgba(0,0,0,0.25); }
  .track-thumb { width: 100%; height: 100%; object-fit: cover; border-radius: 1rem; }
  .track-info { width: 90%; max-width: 560px; margin-top: 0.75rem; display: flex; flex-direction: column; gap: 0.2rem; align-items: center; text-align: center; }
  .track-title { font-size: 1.55rem; font-weight: 800; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; text-shadow: 0 1px 3px rgba(0,0,0,0.35); }
  :global(.dark) .track-title { text-shadow: 0 1px 3px rgba(0,0,0,0.6); }
  .track-artist { font-size: 1rem; color: rgba(0,0,0,0.65); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; min-width: 0; text-shadow: 0 1px 2px rgba(0,0,0,0.25); }
  :global(.dark) .track-artist { text-shadow: 0 1px 2px rgba(0,0,0,0.58); }
  :global(.dark) .track-artist { color: rgba(255,255,255,0.65); }
  .track-meta { display: flex; align-items: center; justify-content: center; gap: 0.5rem; margin-top: 0.35rem; flex-wrap: wrap; }
  .meta-chip { font-size: 0.7rem; font-weight: 500; padding: 0.1rem 0.45rem; border-radius: 999px; background: rgba(0,0,0,0.08); color: rgba(0,0,0,0.65); max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .meta-chip { background: rgba(255,255,255,0.12); color: rgba(255,255,255,0.7); }
  .meta-text { font-size: 0.72rem; color: rgba(0,0,0,0.58); }
  :global(.dark) .meta-text { color: rgba(255,255,255,0.5); }
  .seek-wrap-inner { width: min(95dvw, 560px); cursor: pointer; }
  .seek-bar { height: 0.3125rem; width: 100%; background: rgba(0,0,0,0.05); border-radius: 9999px; overflow: hidden; position: relative; transition: transform 200ms; }
  .seek-bar.seek-active { height: 0.625rem; }
  :global(.dark) .seek-bar { background: rgba(255,255,255,0.05); }
  .played-fill { height: 100%; background: #ef4444; position: absolute; }
  :global(.dark) .played-fill { background: #7f1d1d; }
  .time-row { display: flex; flex-direction: row; justify-content: space-between; align-items: center; font-size: 0.875rem; width: min(95dvw, 560px); margin-top: 0.25rem; }
  .controls-row { display: flex; flex-direction: row; align-items: center; justify-content: space-evenly; width: min(95dvw, 560px); margin-top: 0.75rem; }
  .ctrl-btn-sm { padding: 0; margin: 0; width: 1.5rem; background: transparent; border: none; cursor: pointer; }
  .ctrl-btn-sm.active { color: #7c3aed; }
  :global(.dark) .ctrl-btn-sm.active { color: #7c3aed; }
  .ctrl-btn-md { padding: 0; margin: 0; width: 2.8rem; height: 2.8rem; background: transparent; border: none; cursor: pointer; color: rgba(255,255,255,0.9); }
  .ctrl-btn-md.disabled { color: rgba(255,255,255,0.3); cursor: default; }
  .ctrl-btn-md:not(.disabled) { color: #fff; font-weight: 800; }
  :global(.dark) .ctrl-btn-md.disabled { color: rgba(255,255,255,0.25); }
  .ctrl-btn-lg { padding: 0.75rem; margin: 0; width: 4rem; height: 4rem; border-radius: 999px; background: transparent; color: #7c3aed; border: none; cursor: pointer; }
  :global(.dark) .ctrl-btn-lg { color: #7c3aed; }
  .ctrl-icon { width: 100%; height: 100%; }

  .tail-tabs { display: flex; gap: 0.5rem; width: 90%; max-width: 420px; margin: 1.25rem auto 0; padding: 0.25rem; border-radius: 999px; background: rgba(0,0,0,0.06); }
  :global(.dark) .tail-tabs { background: rgba(255,255,255,0.08); }
  .tail-tab { flex: 1; border: none; border-radius: 999px; padding: 0.5rem 0.75rem; font-size: 0.875rem; font-weight: 600; cursor: pointer; background: transparent; color: inherit; opacity: 0.6; }
  .tail-tab.active { background: #7c3aed; color: #fff; opacity: 1; }
  .tail-content { width: 100%; display: flex; flex-direction: column; align-items: stretch; margin-top: 0.75rem; padding-bottom: 0; }
  .tail-queue { width: 100%; max-width: 680px; margin: 0 auto; padding: 0 1rem; box-sizing: border-box; }
  .tail-q-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.25rem; max-height: 40dvh; overflow-y: auto; overflow-x: hidden; }
  .tail-q-row { display: flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.25rem; border-bottom: 1px solid rgba(0,0,0,0.08); }
  :global(.dark) .tail-q-row { border-bottom-color: rgba(255,255,255,0.08); }
  .tail-q-row.current { background: rgba(124,58,237,0.08); border-radius: 0.5rem; }
  .tail-q-index { width: 1.25rem; text-align: center; font-size: 0.75rem; color: rgba(0,0,0,0.58); flex-shrink: 0; }
  :global(.dark) .tail-q-index { color: rgba(255,255,255,0.5); }
  .tail-q-playing { display: inline-grid; place-items: center; color: #7c3aed; }
  .tail-q-playing svg { width: 0.8rem; height: 0.8rem; display: block; }
  .tail-q-cover { width: 2.25rem; height: 2.25rem; border-radius: 0.4rem; object-fit: cover; flex-shrink: 0; }
  .tail-q-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
  .tail-q-name { font-size: 0.875rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 1px 2px rgba(0,0,0,0.2); }
  :global(.dark) .tail-q-name { text-shadow: 0 1px 2px rgba(0,0,0,0.58); }
  .tail-q-artist { font-size: 0.75rem; color: rgba(0,0,0,0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 1px 2px rgba(0,0,0,0.15); }
  :global(.dark) .tail-q-artist { text-shadow: 0 1px 2px rgba(0,0,0,0.4); }
  :global(.dark) .tail-q-artist { color: rgba(255,255,255,0.55); }
  .tail-q-remove { width: 1.9rem; height: 1.9rem; padding: 0; display: grid; place-items: center; border: none; border-radius: 999px; background: rgba(0,0,0,0.06); color: #ef4444; cursor: pointer; }
  .tail-q-remove svg { width: 1rem; height: 1rem; display: block; }
  :global(.dark) .tail-q-remove { background: rgba(255,255,255,0.1); color: #f87171; }
  .tail-empty { padding: 1rem 0; text-align: center; color: rgba(0,0,0,0.55); font-size: 0.875rem; }
  :global(.dark) .tail-empty { color: rgba(255,255,255,0.55); }

  @media (prefers-reduced-motion: reduce) {
    .track-view.vt-fallback { animation: none; }
  }

</style>
