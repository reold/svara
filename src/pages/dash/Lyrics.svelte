<script lang="ts">
  import { onMount, onDestroy, tick } from "svelte";
  import { hasOpenModal } from "../../App.svelte";
  import { usePlayer } from "../../player.svelte";
  import { decodeHtml } from "../../lib/text";

  let {
    content,
    color,
    secondary = color,
    image = "",
    time = $bindable(0),
    handleSeek,
    loading = false,
    immersive = $bindable(false),
  }: {
    content: { time: number; text: string }[];
    time: number;
    color: string;
    secondary?: string;
    image?: string;
    handleSeek: (time: number) => void;
    loading?: boolean;
    immersive?: boolean;
  } = $props();

  let prevColor = $state(color);
  let prevSecondary = $state(secondary);
  let prevImage = $state(image);
  let fading = $state(false);
  let fadeTimer: ReturnType<typeof setTimeout> | null = null;

  $effect(() => {
    if (color === prevColor && secondary === prevSecondary && image === prevImage) return;
    fading = true;
    if (fadeTimer) clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => {
      prevColor = color;
      prevSecondary = secondary;
      prevImage = image;
      fading = false;
      fadeTimer = null;
    }, 4000);
    return () => {
      if (fadeTimer) {
        clearTimeout(fadeTimer);
        fadeTimer = null;
      }
    };
  });

  let container: HTMLUListElement | undefined = $state();
  let previousLyricEle: HTMLElement | null = null;
  let prevActiveIndex = -1;

  // Scroll-intent bookkeeping. Only real user input (wheel, touch drag,
  // scroll keys) may promote the lyrics panel into immersive mode.
  // Auto-follow and seek-driven scrolling are explicitly marked
  // programmatic and ignored by the scroll handler.
  let programmatic = false;
  let programmaticTimer: ReturnType<typeof setTimeout> | null = null;
  let suppressUntil = 0;
  let userIntent = false;
  let lastIntentTime = 0;
  let touchStartY = 0;
  let touchActive = false;
  let savedScrollTop = 0;

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

  const markProgrammatic = (ms = 700) => {
    programmatic = true;
    suppressUntil = Math.max(suppressUntil, now() + ms);
    if (programmaticTimer) clearTimeout(programmaticTimer);
    programmaticTimer = setTimeout(() => {
      programmatic = false;
      programmaticTimer = null;
    }, ms);
  };

  const endProgrammatic = () => {
    if (programmaticTimer) {
      clearTimeout(programmaticTimer);
      programmaticTimer = null;
    }
    programmatic = false;
    suppressUntil = 0;
  };

  const canScrollList = () =>
    !!container && container.scrollHeight > container.clientHeight + 1;

  const noteIntent = () => {
    userIntent = true;
    lastIntentTime = now();
  };

  const activeIndex = $derived(
    content.findIndex(
      (block, i) =>
        time >= block.time &&
        time < (content[i + 1]?.time ?? Number.POSITIVE_INFINITY),
    ),
  );

  $effect(() => {
    if (immersive) return;
    if (activeIndex === prevActiveIndex) return;
    prevActiveIndex = activeIndex;
    if (!container) return;
    const lyricEle = container.querySelector<HTMLElement>(
      '.lyric-item[aria-current="true"]',
    );
    if (!lyricEle) {
      previousLyricEle = null;
      return;
    }
    if (lyricEle === previousLyricEle) return;
    previousLyricEle = lyricEle;

    const cRect = container.getBoundingClientRect();
    const lRect = lyricEle.getBoundingClientRect();
    const rawTop =
      container.scrollTop +
      (lRect.top - cRect.top) -
      (container.clientHeight - lRect.height) / 2;
    const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
    const targetTop = Math.max(0, Math.min(rawTop, maxTop));
    if (Math.abs(targetTop - container.scrollTop) < 2) return;

    const reduced = prefersReducedMotion();
    markProgrammatic(reduced ? 200 : 900);
    container.scrollTo({
      top: targetTop,
      behavior: reduced ? "auto" : "smooth",
    });
  });

  const enterImmersive = () => {
    if (immersive || !container) return;
    if (!canScrollList()) return;
    savedScrollTop = container.scrollTop;
    userIntent = false;
    immersive = true;
  };

  const exitImmersive = () => {
    if (!immersive) return;
    immersive = false;
    userIntent = false;
    prevActiveIndex = activeIndex;
    previousLyricEle = null;
    // Restore the list position once the non-immersive layout is back.
    markProgrammatic(900);
    tick().then(() => {
      const restore = () => {
        if (container) container.scrollTop = savedScrollTop;
      };
      requestAnimationFrame(() => {
        restore();
        requestAnimationFrame(restore);
      });
    });
  };

  const handleScroll = () => {
    if (!container || immersive) return;
    const t = now();
    if (programmatic || t < suppressUntil) return;
    if (!userIntent || t - lastIntentTime > 1500) return;
    if (!canScrollList()) return;
    enterImmersive();
  };

  const handleScrollEnd = () => {
    if (programmatic) endProgrammatic();
  };

  const handleWheel = (e: WheelEvent) => {
    if (immersive) return;
    if (Math.abs(e.deltaY) < 1 && Math.abs(e.deltaX) < 1) return;
    noteIntent();
    if (canScrollList()) enterImmersive();
  };

  const handleTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartY = e.touches[0].clientY;
    touchActive = true;
    userIntent = false;
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!touchActive || e.touches.length !== 1 || immersive) return;
    const dy = e.touches[0].clientY - touchStartY;
    if (Math.abs(dy) < 8) return;
    noteIntent();
    if (canScrollList()) enterImmersive();
  };

  const handleTouchEnd = () => {
    touchActive = false;
  };

  const handleListKeydown = (e: KeyboardEvent) => {
    if (immersive) return;
    if (!["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(e.key))
      return;
    noteIntent();
    if (canScrollList()) enterImmersive();
  };

  const seekTo = (at: number) => {
    userIntent = false;
    markProgrammatic(600);
    handleSeek(at);
  };

  onMount(() => {
    // Capture phase so Escape leaves immersive lyrics before the player's
    // own Escape handler (and before any open ActionSheet) sees it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !immersive) return;
      if (hasOpenModal()) return;
      e.preventDefault();
      e.stopPropagation();
      exitImmersive();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  onDestroy(() => {
    if (fadeTimer) clearTimeout(fadeTimer);
    if (programmaticTimer) clearTimeout(programmaticTimer);
    previousLyricEle = null;
    touchActive = false;
  });

  function lineStyle(i: number) {
    const d = activeIndex < 0 ? 99 : Math.abs(i - activeIndex);
    if (d === 0) return "opacity: 1; filter: none; transform: scale(1.04);";
    if (d === 1)
      return "opacity: 0.58; filter: blur(0.4px); transform: scale(1);";
    if (d === 2)
      return "opacity: 0.4; filter: blur(0.9px); transform: scale(0.98);";
    return "opacity: 0.28; filter: blur(1.6px); transform: scale(0.96);";
  }
</script>

<div class="lyrics-panel {immersive ? 'immersive' : ''}" class:dark-panel={true}>
  <div class="lyrics-backdrop" class:fading class:has-image={!!image}>
    <div class="lyrics-layer layer-old" style="--lyr-color: {prevColor}; --lyr-secondary: {prevSecondary};">
      {#if prevImage}
        <div class="lyrics-art" style:background-image="url('{prevImage}')"></div>
      {/if}
      <div class="lyrics-tint"></div>
    </div>
    <div class="lyrics-layer layer-new" style="--lyr-color: {color}; --lyr-secondary: {secondary};">
      {#if image}
        <div class="lyrics-art" style:background-image="url('{image}')"></div>
      {/if}
      <div class="lyrics-tint"></div>
    </div>
    <div class="lyrics-scrim" aria-hidden="true"></div>
  </div>

  <button
    class="lyrics-close"
    onclick={exitImmersive}
    aria-label="Exit immersive lyrics"
    aria-hidden={!immersive}
    tabindex={immersive ? 0 : -1}
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  </button>

  {#if immersive}
    <div class="immersive-miniplayer">
      <div class="immersive-miniplayer-inner">
        {#if usePlayer.info.meta.img}
          <img
            src={usePlayer.info.meta.img}
            alt=""
            class="immersive-mini-cover"
          />
        {/if}
        <div class="immersive-mini-info">
          <p class="immersive-mini-title">
            {decodeHtml(usePlayer.info.meta.title)}
          </p>
          <p class="immersive-mini-artist">
            {decodeHtml(usePlayer.info.meta.artist)}
          </p>
        </div>
        <button
          class="immersive-mini-btn"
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
            class="immersive-mini-icon"
            aria-hidden="true"
          >
            {#if usePlayer.info.playing}
              <path
                fill-rule="evenodd"
                d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z"
                clip-rule="evenodd"
              />
            {:else}
              <path
                fill-rule="evenodd"
                d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z"
                clip-rule="evenodd"
              />
            {/if}
          </svg>
        </button>
        <button
          class="immersive-mini-btn"
          class:disabled={usePlayer.info.queue.length - 1 <= usePlayer.info.qi}
          disabled={usePlayer.info.queue.length - 1 <= usePlayer.info.qi}
          aria-label="next song"
          onclick={() => usePlayer.playback.next()}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            class="immersive-mini-icon"
            aria-hidden="true"
          >
            <path
              fill-rule="evenodd"
              d="M16.28 11.47a.75.75 0 0 1 0 1.06l-7.5 7.5a.75.75 0 0 1-1.06-1.06L14.69 12 7.72 5.03a.75.75 0 0 1 1.06-1.06l7.5 7.5Z"
              clip-rule="evenodd"
            />
          </svg>
        </button>
      </div>
      <div class="immersive-mini-progress" aria-hidden="true">
        <div
          class="immersive-mini-progress-fill"
          style="width: {usePlayer.info.dur
            ? (usePlayer.info.t / usePlayer.info.dur) * 100
            : 0}%;"
        ></div>
      </div>
    </div>

    <div class="lyrics-head">
      <h2 class="lyrics-title">
        Lyrics <span class="powered-badge">Powered by LRCLIB</span>
      </h2>
    </div>
  {/if}

  <ul
    class="lyrics-list"
    bind:this={container}
    onscroll={handleScroll}
    onscrollend={handleScrollEnd}
    onwheel={handleWheel}
    ontouchstart={handleTouchStart}
    ontouchmove={handleTouchMove}
    ontouchend={handleTouchEnd}
    ontouchcancel={handleTouchEnd}
    onkeydown={handleListKeydown}
  >
    {#each content as block, bi (bi)}
      {@const isCurrent = bi === activeIndex}
      <li class="lyric-item" aria-current={isCurrent ? "true" : undefined} style={lineStyle(bi)}>
        <button
          class="lyric-btn"
          id={isCurrent ? "current-lyric" : ""}
          onclick={() => seekTo(block.time)}>{block.text}</button
        >
      </li>
    {:else}
      <li class="lyric-empty">
        {#if loading}
          <span class="lyric-spinner" aria-label="loading lyrics"></span>
        {:else}
          Currently not available. You can contribute lyrics through
          <a class="lyric-link" href="https://lrclib.net/" target="_blank" rel="noopener noreferrer">LRCLIB</a>
        {/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .lyrics-panel {
    position: relative;
    width: 100%;
    margin-top: 1.25rem;
    padding: 1rem 0 0;
    border-radius: 1.25rem 1.25rem 0 0;
    overflow: hidden;
    isolation: isolate;
    color: #fff;
    background: #09090b;
  }
  .lyrics-panel.immersive {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100dvh;
    margin: 0;
    border-radius: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .lyrics-close {
    position: fixed;
    top: max(0.75rem, env(safe-area-inset-top));
    right: max(0.75rem, env(safe-area-inset-right));
    z-index: 61;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    display: grid;
    place-items: center;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: rgba(18, 18, 20, 0.5);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    backdrop-filter: blur(14px) saturate(1.2);
    color: #fff;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transform: scale(0.9);
    transition:
      opacity 180ms ease,
      transform 180ms ease,
      background-color 160ms ease,
      visibility 0s linear 180ms;
  }
  .lyrics-close svg {
    width: 1.25rem;
    height: 1.25rem;
    display: block;
  }
  .lyrics-close:hover {
    background: rgba(38, 38, 42, 0.66);
  }
  .lyrics-close:active {
    transform: scale(0.94);
  }
  .lyrics-close:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
  }
  .lyrics-panel.immersive .lyrics-close {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: scale(1);
    transition:
      opacity 200ms ease,
      transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
      background-color 160ms ease,
      visibility 0s linear 0s;
  }
  .lyrics-panel.immersive .lyrics-close:active {
    transform: scale(0.94);
  }
  @property --lyr-color { syntax: "<color>"; inherits: true; initial-value: #7008e7; }
  @property --lyr-secondary { syntax: "<color>"; inherits: true; initial-value: #7008e7; }
  .lyrics-backdrop { position: absolute; inset: 0; z-index: -1; overflow: hidden; background: #09090b; }
  .lyrics-layer { position: absolute; inset: 0; overflow: hidden; background-color: var(--lyr-secondary); }
  .lyrics-art {
    position: absolute;
    inset: -20%;
    background-size: cover;
    background-position: center;
    filter: blur(28px) saturate(1.3);
    transform: scale(1.1);
    opacity: 0.85;
  }
  .lyrics-tint {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      color-mix(in srgb, var(--lyr-secondary) 55%, #09090b),
      color-mix(in srgb, var(--lyr-color) 42%, #09090b)
    );
  }
  .lyrics-backdrop.has-image .lyrics-tint {
    background: linear-gradient(
      180deg,
      var(--lyr-secondary) 0%,
      color-mix(in srgb, var(--lyr-secondary) 78%, transparent) 24%,
      color-mix(in srgb, var(--lyr-color) 30%, transparent) 56%,
      color-mix(in srgb, var(--lyr-color) 10%, transparent) 100%
    );
  }
  .lyrics-scrim {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      rgba(9, 9, 11, 0.5),
      rgba(9, 9, 11, 0.64) 55%,
      rgba(9, 9, 11, 0.78)
    );
    pointer-events: none;
  }
  .lyrics-backdrop.has-image .lyrics-scrim {
    background: linear-gradient(
      180deg,
      rgba(9, 9, 11, 0) 0%,
      rgba(9, 9, 11, 0.12) 40%,
      rgba(9, 9, 11, 0.38) 78%,
      rgba(9, 9, 11, 0.5) 100%
    );
  }
  .layer-old { opacity: 0; }
  .layer-new { opacity: 1; }
  .lyrics-backdrop.fading .layer-old { animation: lyrFadeOut 4s ease forwards; }
  .lyrics-backdrop.fading .layer-new { animation: lyrFadeIn 4s ease forwards; }
  @keyframes lyrFadeOut { from { opacity: 1; } to { opacity: 0; } }
  @keyframes lyrFadeIn { from { opacity: 0; } to { opacity: 1; } }
  .lyrics-head {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 47rem;
    margin: 0 auto;
    padding: 0 1.25rem;
    box-sizing: border-box;
    flex: none;
  }
  .lyrics-title { font-size: 1.25rem; font-weight: 700; line-height: 1.4; color: rgba(255, 255, 255, 0.94); }
  .powered-badge {
    font-size: 0.5rem;
    font-weight: 500;
    color: rgba(255, 255, 255, 0.68);
    background: rgba(255, 255, 255, 0.12);
    padding: 0.125rem 0.3rem;
    border-radius: 0.25rem;
    letter-spacing: 0.02em;
    vertical-align: middle;
  }
  .lyrics-panel.immersive .lyrics-head {
    padding-top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.75rem);
  }
  .immersive-miniplayer {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 3;
    box-sizing: border-box;
    padding: max(0.75rem, env(safe-area-inset-top))
      max(4.5rem, calc(env(safe-area-inset-right) + 4.75rem)) 0.75rem
      max(0.75rem, env(safe-area-inset-left));
    background: linear-gradient(180deg, rgba(9, 9, 11, 0.78), rgba(9, 9, 11, 0.46));
    -webkit-backdrop-filter: blur(16px) saturate(1.25);
    backdrop-filter: blur(16px) saturate(1.25);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
  .immersive-miniplayer-inner {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    width: 100%;
    max-width: 47rem;
    margin: 0 auto;
  }
  .immersive-mini-cover {
    width: 2.75rem;
    height: 2.75rem;
    aspect-ratio: 1;
    border-radius: 0.5rem;
    object-fit: cover;
    flex-shrink: 0;
  }
  .immersive-mini-info {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .immersive-mini-title {
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.3;
    color: rgba(255, 255, 255, 0.96);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .immersive-mini-artist {
    font-size: 0.75rem;
    line-height: 1.3;
    color: rgba(255, 255, 255, 0.64);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .immersive-mini-btn {
    padding: 0;
    margin: 0;
    width: 2.25rem;
    height: 2.25rem;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: #fff;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .immersive-mini-btn.disabled {
    color: rgba(255, 255, 255, 0.28);
    cursor: default;
  }
  .immersive-mini-btn:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
  }
  .immersive-mini-icon {
    width: 1.5rem;
    height: 1.5rem;
    display: block;
  }
  .immersive-mini-progress {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
    background: rgba(255, 255, 255, 0.12);
    overflow: hidden;
  }
  .immersive-mini-progress-fill {
    height: 100%;
    background: #a78bfa;
  }
  .lyrics-list {
    position: relative;
    z-index: 1;
    width: 100%;
    max-height: 68dvh;
    box-sizing: border-box;
    padding: 1.5rem 1.25rem 2rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.65rem;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    scroll-behavior: auto;
    -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 28px, #000 calc(100% - 28px), transparent 100%);
    mask-image: linear-gradient(to bottom, transparent 0, #000 28px, #000 calc(100% - 28px), transparent 100%);
  }
  .lyrics-panel.immersive .lyrics-list {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    padding-top: 0.75rem;
    padding-bottom: max(4rem, calc(env(safe-area-inset-bottom) + 2.5rem));
  }
  .lyric-item {
    width: 100%;
    max-width: 44rem;
    transition: opacity 320ms ease, filter 320ms ease, transform 320ms ease;
    will-change: opacity, filter, transform;
  }
  .lyric-btn {
    margin: 0;
    padding: 0;
    text-align: center;
    color: inherit;
    line-height: 1.5;
    font-size: clamp(1.5rem, 6.6dvw, 1.9rem);
    font-weight: 600;
    background: transparent;
    border: none;
    cursor: pointer;
    width: 100%;
    overflow-wrap: anywhere;
    -webkit-tap-highlight-color: transparent;
  }
  .lyric-btn:focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.7);
    outline-offset: 4px;
    border-radius: 0.25rem;
  }
  .lyric-empty {
    color: rgba(255, 255, 255, 0.72);
    text-align: center;
    min-height: 36dvh;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    line-height: 1.5;
  }
  .lyric-spinner {
    width: 2rem;
    height: 2rem;
    border: 3px solid rgba(255, 255, 255, 0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: lyric-spin 0.8s linear infinite;
  }
  @keyframes lyric-spin { to { transform: rotate(360deg); } }
  .lyric-link {
    color: #bfdbfe;
    text-decoration: underline;
    text-underline-offset: 3px;
    text-decoration-thickness: 1px;
  }
  @media (prefers-reduced-motion: reduce) {
    .lyric-item,
    .lyrics-close,
    .lyrics-panel.immersive .lyrics-close {
      transition-duration: 0.01ms !important;
    }
    .lyric-spinner { animation-duration: 1.6s; }
    .lyrics-backdrop.fading .layer-old,
    .lyrics-backdrop.fading .layer-new {
      animation-duration: 0.01ms !important;
    }
  }
</style>
