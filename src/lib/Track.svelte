<script module lang="ts">
  type OpenSwipe = { close: () => void };
  let openSwipeRow: OpenSwipe | null = null;
</script>

<script lang="ts">
  import { decodeHtml } from "./text";

  import { fade } from "svelte/transition";
  import { ShapesSolid } from "flowbite-svelte-icons";

  const {
    track,
    playing = false,
    chips = [],
    onPlay,
    onMoreActions,
    onQueue,
  }: {
    track: { title: string; subtitle: string; image?: string };
    playing?: boolean;
    chips?: string[];
    onPlay?: () => void;
    onMoreActions?: () => void;
    onQueue?: () => void | Promise<void>;
  } = $props();

  const ACTION_WIDTH = 92;
  const FULL_RATIO = 0.58;
  const REVEAL_RATIO = 0.5;

  let wrapEl: HTMLDivElement | undefined = $state();
  let contentEl: HTMLDivElement | undefined = $state();

  let openState = $state(false);
  let dragging = $state(false);
  let fullArmed = $state(false);
  let focused = $state(false);
  let busy = $state(false);

  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let baseX = 0;
  let lastX = 0;
  let lastT = 0;
  let velocity = 0;
  let axis: "none" | "x" | "y" = "none";
  let currentX = 0;
  let rowWidth = 0;
  let suppressClick = false;
  let openCleanup: (() => void) | null = null;
  let rafId = 0;
  let pendingX = 0;
  let pendingArmed = false;

  const reduceMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  function applyX(x: number, animate: boolean) {
    if (!contentEl) return;
    contentEl.style.transition = animate
      ? reduceMotion()
        ? "none"
        : "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)"
      : "none";
    contentEl.style.setProperty("--swipe-x", `${x}px`);
  }

  function onOutsidePointer(e: PointerEvent) {
    if (pointerId !== null) return;
    if (wrapEl && e.target instanceof Node && !wrapEl.contains(e.target)) {
      snapClosed();
    }
  }

  function onAnyScroll() {
    if (pointerId === null) snapClosed();
  }

  function watchOpen() {
    if (openCleanup) return;
    document.addEventListener("pointerdown", onOutsidePointer, true);
    document.addEventListener("scroll", onAnyScroll, true);
    openCleanup = () => {
      document.removeEventListener("pointerdown", onOutsidePointer, true);
      document.removeEventListener("scroll", onAnyScroll, true);
    };
  }

  function unwatchOpen() {
    openCleanup?.();
    openCleanup = null;
  }

  function snapOpen() {
    openState = true;
    if (openSwipeRow && openSwipeRow !== self) openSwipeRow.close();
    openSwipeRow = self;
    currentX = -ACTION_WIDTH;
    applyX(currentX, true);
    watchOpen();
  }

  function snapClosed() {
    openState = false;
    fullArmed = false;
    currentX = 0;
    applyX(0, true);
    unwatchOpen();
    if (openSwipeRow === self) openSwipeRow = null;
  }

  const self: OpenSwipe = {
    close: () => {
      if (pointerId === null) snapClosed();
    },
  };

  function clearWindowListeners() {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onEnd);
    window.removeEventListener("pointercancel", onCancel);
  }

  function onDown(e: PointerEvent) {
    if (!onQueue || busy) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (pointerId !== null) return;

    if (openSwipeRow && openSwipeRow !== self) openSwipeRow.close();

    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    lastT = performance.now();
    velocity = 0;
    baseX = openState ? -ACTION_WIDTH : 0;
    currentX = baseX;
    axis = "none";
    focused = true;
    rowWidth = wrapEl?.getBoundingClientRect().width || window.innerWidth;

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onCancel);
  }

  function onMove(e: PointerEvent) {
    if (e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (axis === "none") {
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      if (ax < 6 && ay < 6) return;
      if (ay > ax) {
        axis = "y";
        return;
      }
      if (dx > 0 && !openState) {
        axis = "y";
        return;
      }
      axis = "x";
      dragging = true;
      try { wrapEl?.setPointerCapture(pointerId); } catch {}
    }

    if (axis !== "x") return;
    if (e.cancelable) e.preventDefault();

    const now = performance.now();
    const dt = now - lastT;
    if (dt > 0) velocity = (e.clientX - lastX) / dt;
    lastX = e.clientX;
    lastT = now;

    let raw = baseX + dx;
    if (raw > 0) raw = Math.min(raw * 0.15, 16);
    const maxLeft = -rowWidth * 0.7;
    if (raw < maxLeft) raw = maxLeft + (raw - maxLeft) * 0.18;

    currentX = raw;
    pendingX = raw;
    pendingArmed = !!onQueue && raw <= -rowWidth * FULL_RATIO;
    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (contentEl) {
          contentEl.style.transition = "none";
          contentEl.style.setProperty("--swipe-x", `${pendingX}px`);
        }
        fullArmed = pendingArmed;
      });
    }
  }

  function finish(success: boolean) {
    clearWindowListeners();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (contentEl) {
      contentEl.style.transition = "none";
      contentEl.style.setProperty("--swipe-x", `${pendingX || currentX}px`);
    }
    fullArmed = pendingArmed;
    pointerId = null;
    focused = false;

    if (axis !== "x") {
      axis = "none";
      dragging = false;
      fullArmed = false;
      return;
    }

    axis = "none";
    dragging = false;
    const wasFull = fullArmed;
    const x = currentX;
    const v = velocity;
    fullArmed = false;

    suppressClick = true;
    window.setTimeout(() => {
      suppressClick = false;
    }, 90);

    if (!success) {
      if (openState) snapOpen();
      else snapClosed();
      return;
    }

    if (wasFull && onQueue) {
      runAction();
      snapClosed();
      return;
    }

    const shouldOpen =
      v < -0.35 || (v <= 0.35 && x < -ACTION_WIDTH * REVEAL_RATIO);
    if (shouldOpen) snapOpen();
    else snapClosed();
  }

  function onEnd(e: PointerEvent) {
    if (e.pointerId !== pointerId) return;
    finish(true);
  }

  function onCancel(e: PointerEvent) {
    if (e.pointerId !== pointerId) return;
    finish(false);
  }

  function runAction() {
    if (!onQueue || busy) return;
    busy = true;
    try {
      const out = onQueue();
      if (out && typeof (out as Promise<void>).then === "function") {
        (out as Promise<void>).finally(() => {
          busy = false;
        });
      } else {
        busy = false;
      }
    } catch {
      busy = false;
    }
  }

  function tapAction(e: MouseEvent) {
    e.stopPropagation();
    runAction();
    snapClosed();
  }

  $effect(() => {
    const el = wrapEl;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      }
    };
    el.addEventListener("click", onClick, true);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener("click", onClick, true);
      clearWindowListeners();
      unwatchOpen();
      if (openSwipeRow === self) openSwipeRow = null;
    };
  });
</script>

<div
  class="swipe-wrap"
  bind:this={wrapEl}
  onpointerdown={onDown}
  role="group"
  aria-label="track row"
>
  {#if onQueue}
    <div class="swipe-action-layer {openState || dragging ? 'active' : ''} {fullArmed ? 'armed' : ''}">
      <button
        class="swipe-action-btn"
        aria-label="add to queue"
        aria-hidden={!openState}
        tabindex={openState ? 0 : -1}
        onclick={tapAction}
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="swipe-action-icon">
          <path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25ZM12.75 9a.75.75 0 0 0-1.5 0v2.25H9a.75.75 0 0 0 0 1.5h2.25V15a.75.75 0 0 0 1.5 0v-2.25H15a.75.75 0 0 0 0-1.5h-2.25V9Z" clip-rule="evenodd" />
        </svg>
        <span>Queue</span>
      </button>
    </div>
  {/if}

  <div
    bind:this={contentEl}
    transition:fade={{ duration: 200 }}
    class="track-row swipe-content {focused ? 'focused' : ''} {onQueue ? 'has-swipe' : ''}"
    role="button"
    tabindex="0"
    onkeydown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!playing && onPlay) onPlay();
      }
    }}
  >
    <button
      class="cover-btn {focused ? 'scaled' : ''}"
      aria-label="play track"
      onclick={() => {
        if (!playing && onPlay) {
          onPlay();
        }
      }}
    >
      {#if track.image}
        <img src={track.image} alt="cover art" class="cover-img" loading="lazy" />
      {:else}
        <ShapesSolid class="icon-10" />
      {/if}
    </button>
    <button
      class="info-btn"
      onclick={() => {
        if (!playing && onPlay) {
          onPlay();
        }
      }}
    >
      <h2 class="track-title {playing ? 'playing' : ''}">
        {decodeHtml(track.title)}
      </h2>
      <span class="track-meta-line">
        <span class="track-subtitle">
          {#if playing}
            <span class="playing-bars" aria-label="now playing"><i></i><i></i><i></i></span>
          {/if}
          {decodeHtml(track.subtitle)}
        </span>
        {#if chips.length > 0}
          <span class="track-chips">
            {#each chips.filter(Boolean) as chip}
              <span class="chip">{chip}</span>
            {/each}
          </span>
        {/if}
      </span>
    </button>

    <button class="more-btn" aria-label="more options" onclick={onMoreActions}>
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" class="more-icon">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" />
      </svg>
    </button>
  </div>
</div>

<style>
  .swipe-wrap {
    position: relative;
    width: 100%;
    overflow: hidden;
    touch-action: pan-y;
  }
  .swipe-action-layer {
    position: absolute;
    inset: 0;
    z-index: 0;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    background: #7c3aed;
    opacity: 0;
    transition: opacity 120ms linear;
  }
  .swipe-action-layer.active { opacity: 1; }
  .swipe-action-layer.armed { background: #6d28d9; }
  :global(.dark) .swipe-action-layer { background: #8b5cf6; }
  :global(.dark) .swipe-action-layer.armed { background: #7c3aed; }
  .swipe-action-btn {
    width: 92px;
    height: 100%;
    padding: 0 0.5rem;
    border: none;
    background: transparent;
    color: #fff;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    font-size: 0.75rem;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
  }
  .swipe-action-icon { width: 1.15rem; height: 1.15rem; flex-shrink: 0; }
  .swipe-action-layer.armed .swipe-action-btn { transform: scale(1.06); }
  .swipe-action-btn { transition: transform 160ms ease-out; }

  .track-row {
    position: relative;
    z-index: 1;
    width: 100%;
    min-height: 4.5rem;
    padding: 0.25rem 0.25rem 0.25rem 0.375rem;
    color: #000;
    overflow: hidden;
    display: flex; flex-direction: row; align-items: center; gap: 0.125rem;
    border-bottom: 0;
    border-top: 1px solid rgba(0,0,0,0.05);
    user-select: none;
    -webkit-user-select: none;
    transition: background-color 100ms;
    background: #fff;
    will-change: transform;
  }
  .track-row.has-swipe { transform: translate3d(var(--swipe-x, 0px), 0, 0); }
  :global(.dark) .track-row { color: #fff; border-top-color: rgba(255,255,255,0.05); background: #000; }
  .track-row.focused { background: #f4f4f5; }
  :global(.dark) .track-row.focused { background: #18181b; }
  .cover-btn {
    padding: 0; margin: 0;
    width: 2.85rem; height: 2.85rem; flex-shrink: 0; border-radius: 0.5rem; overflow: hidden;
    transition: transform 200ms;
    border: none; background: transparent; cursor: pointer;
    display: grid; place-items: center;
  }
  .cover-btn.scaled { transform: scale(1.05); }
  .cover-img { height: 100%; width: 100%; object-fit: cover; }
  .info-btn {
    display: flex; flex-direction: column; gap: 0.1rem; overflow: hidden;
    justify-content: center; text-align: left; flex: 1; min-width: 0;
    border: none; background: transparent; cursor: pointer; padding: 0 0.35rem;
  }
  .track-title { font-weight: 600; font-size: 0.95rem; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .track-title.playing { color: #7c3aed; }
  :global(.dark) .track-title.playing { color: #8b5cf6; }
  .track-meta-line { display: flex; align-items: center; gap: 0.35rem; min-width: 0; max-width: 100%; }
  .track-subtitle {
    font-weight: 400; font-size: 0.75rem;
    color: rgba(0,0,0,0.6);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1;
    display: flex; align-items: center; gap: 0.3rem;
  }
  :global(.dark) .track-subtitle { color: rgba(255,255,255,0.6); }
  .track-chips { display: flex; align-items: center; gap: 0.2rem; flex-shrink: 0; }
  .chip {
    font-size: 0.6rem; line-height: 1.5; font-weight: 500;
    padding: 0 0.3rem; border-radius: 999px;
    background: rgba(0,0,0,0.07); color: rgba(0,0,0,0.6);
    white-space: nowrap; text-transform: capitalize;
  }
  :global(.dark) .chip { background: rgba(255,255,255,0.1); color: rgba(255,255,255,0.65); }
  .playing-bars { display: inline-flex; align-items: flex-end; gap: 1px; height: 0.7rem; flex-shrink: 0; }
  .playing-bars i { width: 2px; background: #7c3aed; border-radius: 1px; animation: eq 0.8s ease-in-out infinite; }
  .playing-bars i:nth-child(1) { height: 40%; animation-delay: 0s; }
  .playing-bars i:nth-child(2) { height: 90%; animation-delay: 0.15s; }
  .playing-bars i:nth-child(3) { height: 60%; animation-delay: 0.3s; }
  @keyframes eq { 0%, 100% { transform: scaleY(0.4); } 50% { transform: scaleY(1); } }
  .more-btn {
    padding: 0; color: #000; width: 2.25rem; height: 2.25rem; flex-shrink: 0;
    display: grid; place-items: center;
    border: none; background: transparent; cursor: pointer;
  }
  :global(.dark) .more-btn { color: #fff; }
  .more-icon { width: 1.35em; height: 1.35em; stroke: rgba(0,0,0,0.45); }
  :global(.dark) .more-icon { stroke: rgba(255,255,255,0.45); }
  .icon-10 { width: 2rem; height: 2rem; color: rgba(0,0,0,0.4); }
  :global(.dark) .icon-10 { color: rgba(255,255,255,0.4); }
  @media (prefers-reduced-motion: reduce) {
    .playing-bars i { animation: none; }
    .swipe-action-btn { transition: none; }
  }
</style>
