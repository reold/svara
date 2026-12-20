<script lang="ts">
  import { onMount } from "svelte";
  import { registerModal, isTopModal, getModalIndex } from "../App.svelte";

  let { visible = $bindable(false), id, title = undefined, body } = $props();

  let previousVisible = $state(false);
  let panel: HTMLDivElement | undefined = $state();
  let bodyEl: HTMLDivElement | undefined = $state();
  let previousFocus: HTMLElement | null = $state(null);
  let modalIndex = $derived(getModalIndex(id));

  // Mount stays alive through the closing transition. `active` drives the
  // CSS open/closed states; `visible` (the prop) stays the source of truth
  // for focus trapping and the modal history stack.
  let mounted = $state(false);
  let active = $state(false);
  let isMounted = false;
  let openToken = 0;
  let openRaf1 = 0;
  let openRaf2 = 0;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;
  let focusTimer: ReturnType<typeof setTimeout> | null = null;
  const CLOSE_MS = 260;

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const getFocusables = () => {
    if (!panel) return [] as HTMLElement[];
    return Array.from(
      panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      ),
    );
  };

  const openFocus = () => {
    previousFocus = (document.activeElement as HTMLElement) ?? null;
    const focusables = getFocusables();
    if (focusables.length) focusables[0].focus();
    else panel?.focus();
  };

  const closeFocus = () => {
    previousFocus?.focus();
    previousFocus = null;
  };

  const handleKeydown = (e: KeyboardEvent) => {
    if (!visible || !isTopModal(id)) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const focusables = getFocusables();
    if (focusables.length === 0) {
      e.preventDefault();
      panel?.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  let dragY = $state(0);
  let dragging = $state(false);
  let startY = 0;
  let scrollAtStart = 0;

  const close = () => {
    visible = false;
  };

  onMount(() => {
    const handleVisibility = registerModal(id, close);

    $effect(() => {
      if (visible !== previousVisible) {
        handleVisibility(visible);
        previousVisible = visible;
      }
    });

    return () => {
      if (closeTimer) clearTimeout(closeTimer);
      if (focusTimer) clearTimeout(focusTimer);
      cancelAnimationFrame(openRaf1);
      cancelAnimationFrame(openRaf2);
    };
  });

  // Drive the enter/exit CSS transitions while keeping the sheet mounted
  // just long enough to animate out.
  $effect(() => {
    if (visible) {
      const token = ++openToken;
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      cancelAnimationFrame(openRaf1);
      cancelAnimationFrame(openRaf2);
      mounted = true;
      isMounted = true;
      // Let the closed styles paint once before switching to open.
      openRaf1 = requestAnimationFrame(() => {
        openRaf2 = requestAnimationFrame(() => {
          if (token === openToken && visible) active = true;
        });
      });
    } else {
      openToken++;
      cancelAnimationFrame(openRaf1);
      cancelAnimationFrame(openRaf2);
      if (isMounted) {
        active = false;
        if (closeTimer) clearTimeout(closeTimer);
        closeTimer = setTimeout(
          () => {
            mounted = false;
            isMounted = false;
            closeTimer = null;
          },
          prefersReducedMotion() ? 0 : CLOSE_MS,
        );
      }
    }
  });

  $effect(() => {
    if (visible) {
      focusTimer = setTimeout(openFocus, 0);
      return () => {
        if (focusTimer) {
          clearTimeout(focusTimer);
          focusTimer = null;
        }
      };
    }
    closeFocus();
  });

  function onTouchStart(e: TouchEvent) {
    if (e.touches.length !== 1) return;
    startY = e.touches[0].clientY;
    scrollAtStart = bodyEl?.scrollTop ?? 0;
    dragging = false;
  }

  function onTouchMove(e: TouchEvent) {
    if (e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - startY;
    if (dy <= 0) {
      if (dragging) {
        dragging = false;
        dragY = 0;
      }
      return;
    }
    if (scrollAtStart > 0 && !dragging) return;
    if (dy > 0) {
      dragging = true;
      dragY = dy;
    }
  }

  function onTouchEnd() {
    if (!dragging) return;
    const shouldClose = dragY > 110;
    dragging = false;
    dragY = 0;
    if (shouldClose) close();
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if mounted}
  <div
    class="as-overlay"
    class:open={active}
    data-sheet={id}
    style={`z-index: ${100 + modalIndex};`}
    aria-hidden={!visible}
    onclick={(e) => {
      if (e.target === e.currentTarget) close();
    }}
  >
    <div
      bind:this={panel}
      class="as-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? `${id}-title` : undefined}
      aria-label={title ? undefined : "Dialog"}
      tabindex="-1"
      inert={!visible}
      style={dragging ? `transform: translateY(${dragY}px); transition: none;` : ""}
      ontouchstart={onTouchStart}
      ontouchmove={onTouchMove}
      ontouchend={onTouchEnd}
      ontouchcancel={onTouchEnd}
    >
      <div class="as-grabber-wrap">
        <div class="as-grabber"></div>
      </div>
      {#if title}
        <div id={`${id}-title`}>
          {@render title()}
        </div>
      {/if}
      <div class="as-body" bind:this={bodyEl}>
        {@render body()}
      </div>
    </div>
  </div>
{/if}

<style>
  .as-overlay {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    background-color: rgba(0, 0, 0, 0);
    -webkit-backdrop-filter: blur(0px);
    backdrop-filter: blur(0px);
    opacity: 0;
    pointer-events: none;
    transition:
      background-color 240ms ease,
      backdrop-filter 240ms ease,
      -webkit-backdrop-filter 240ms ease,
      opacity 240ms ease;
  }
  .as-overlay.open {
    background-color: rgba(0, 0, 0, 0.4);
    -webkit-backdrop-filter: blur(3px);
    backdrop-filter: blur(3px);
    opacity: 1;
    pointer-events: auto;
  }
  .as-panel {
    width: 100%;
    max-width: 560px;
    max-height: 88dvh;
    display: flex;
    flex-direction: column;
    background: rgba(255, 255, 255, 0.9);
    -webkit-backdrop-filter: blur(28px) saturate(1.4);
    backdrop-filter: blur(28px) saturate(1.4);
    border-radius: 1.5rem 1.5rem 0 0;
    border-top: 1px solid rgba(255, 255, 255, 0.7);
    box-shadow: 0 -12px 48px rgba(0, 0, 0, 0.22);
    padding-bottom: max(env(safe-area-inset-bottom), 0.75rem);
    will-change: transform, opacity;
    transform: translate3d(0, 110%, 0);
    opacity: 0;
    pointer-events: none;
    transition:
      transform 220ms cubic-bezier(0.4, 0, 1, 1),
      opacity 180ms ease;
  }
  .as-overlay.open .as-panel {
    transform: translate3d(0, 0, 0);
    opacity: 1;
    pointer-events: auto;
    transition:
      transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 220ms ease;
  }
  :global(.dark) .as-panel {
    background: rgba(24, 24, 27, 0.92);
    border-top-color: rgba(255, 255, 255, 0.08);
  }
  .as-grabber-wrap {
    flex: none;
    display: flex;
    justify-content: center;
    padding: 0.6rem 0 0.25rem;
  }
  .as-grabber {
    width: 2.25rem;
    height: 0.3rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.18);
  }
  :global(.dark) .as-grabber {
    background: rgba(255, 255, 255, 0.28);
  }
  .as-body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  @media (prefers-reduced-motion: reduce) {
    .as-overlay,
    .as-overlay.open,
    .as-panel,
    .as-overlay.open .as-panel {
      transition-duration: 0.01ms !important;
    }
  }
</style>
