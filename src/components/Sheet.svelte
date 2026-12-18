<script lang="ts">
  import { onMount } from "svelte";
  import { Spring } from "svelte/motion";
  import { fade, slide } from "svelte/transition";
  import { registerModal, isTopModal, getModalIndex } from "../App.svelte";

  let { visible = $bindable(false), id, title, body, size = "full" } = $props();
  let previousVisible = $state(visible);
  let panel: HTMLDivElement | undefined = $state();
  let previousFocus: HTMLElement | null = $state(null);
  let modalIndex = $derived(getModalIndex(id));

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
      handleClose();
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


  const touch = $state({
    held: false,
    originY: 0,
  });

  const handleClose = () => {
    visible = false;
  };

  onMount(() => {
    const handleVisibility = registerModal(id, handleClose);

    $effect(() => {
      if (visible !== previousVisible) {
        handleVisibility(visible);
        previousVisible = visible;
      }
    });
  });

  $effect(() => {
    if (visible) {
      const t = setTimeout(openFocus, 0);
      return () => clearTimeout(t);
    }
    closeFocus();
  });

  const yOffset = new Spring(0, { stiffness: 0.15, damping: 0.8 });
  let dragDismiss = $state(false);

  // Adjust slide transition duration based on dragDismiss flag.
  let slideDuration = $derived(dragDismiss ? 0 : 250);

  function isInsideScrollableDiv(target: HTMLElement) {
    let currentElement = target;
    while (currentElement.id !== "collapse-sheet") {
      const overflowY = window.getComputedStyle(currentElement).overflowY;
      const isScrollable =
        (overflowY === "auto" || overflowY === "scroll") &&
        currentElement.scrollHeight > currentElement.clientHeight;
      if (isScrollable && currentElement.scrollTop > 0) {
        return true;
      }
      currentElement = currentElement.parentElement as HTMLElement;
    }
    return false;
  }

  const handleTouchStart = (e: TouchEvent) => {
    if (isInsideScrollableDiv(e.target as HTMLElement)) return;
    touch.held = true;
    touch.originY = e.touches[0].clientY;
  };

  const handleMove = (e: TouchEvent) => {
    if (!touch.held) return;
    const dY = touch.originY - e.touches[0].clientY;
    if (dY < 0) {
      // Update the spring’s target based on drag distance.
      yOffset.target = dY;
    }
  };

  const handleTouchEnd = () => {
    touch.held = false;
    // If the dragged distance exceeds one-third of the viewport height...
    if (-yOffset.current > document.body.clientHeight / 3) {
      dragDismiss = true;
      // Animate the sheet off-screen by setting the target to -document.body.clientHeight.
      yOffset.target = -document.body.clientHeight;
      // Wait a bit (e.g. 300ms) for the spring animation to complete before hiding the sheet.
      setTimeout(() => {
        handleClose();
        // Reset the spring for next time and clear the dismiss flag.
        yOffset.target = 0;
        dragDismiss = false;
      }, 300);
    } else {
      // Otherwise, spring the sheet back into position.
      yOffset.target = 0;
    }
  };
</script>

<style>
  .sheet-overlay { width: 100%; height: 100dvh; position: absolute; top: 0; overflow-y: hidden; overflow-x: hidden; z-index: 100; }
  .sheet-backdrop { width: 100%; height: 100%; backdrop-filter: brightness(0.4); position: relative; top: 0; }
  .sheet-panel { width: 100%; height: 95dvh; position: absolute; border-radius: 1em 1em 0 0; overflow: hidden; overflow-x: hidden; background: rgba(255,255,255,0.85); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
  .sheet-panel.half { height: 50dvh; }
  :global(.dark) .sheet-panel { background: rgba(24,24,27,0.85); }
  .sheet-handle-wrap { margin-top: 1vh; width: 100%; height: 5px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .sheet-handle { background: rgba(0,0,0,0.58); width: 5ch; height: 100%; border-radius: 9999px; }
  :global(.dark) .sheet-handle { background: rgba(255,255,255,0.5); }
  .sheet-title-row { width: 100%; display: flex; flex-direction: row; justify-content: center; height: 7.5%; margin-top: 5%; position: relative; border-bottom: 1px solid rgba(0,0,0,0.25); font-size: 1.5rem; font-weight: 900; }
  :global(.dark) .sheet-title-row { border-bottom-color: rgba(255,255,255,0.25); }
  .sheet-close { position: absolute; top: calc(-1vh - 5px); right: 1ch; background: transparent; border: none; cursor: pointer; padding: 0; margin: 0; }
  .sheet-close-icon { width: 1.5rem; height: 1.5rem; }
  :global(.dark) .sheet-close-icon { fill: #fff; }
  .sheet-close-icon { fill: #000; }
  .sheet-body { padding: 0.5rem 1rem 1rem; height: 87.5%; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; overflow-y: auto; overflow-x: hidden; }
</style>


<svelte:window onkeydown={handleKeydown} />

{#if visible}
  <div
    class="sheet-overlay"
    id="collapse-sheet"
    data-sheet={id}
    style={`z-index: ${100 + modalIndex};`}
  >
    <div
      class="sheet-backdrop"
      in:fade={{ duration: 300 }}
      out:fade={{ duration: 500 }}
    ></div>
    <div
      bind:this={panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      tabindex="-1"
      ontouchstart={handleTouchStart}
      ontouchmove={handleMove}
      ontouchend={handleTouchEnd}
      class="sheet-panel {size === 'half' ? 'half' : ''}"
      style="bottom: 0px; transform: translate3d(0, {-yOffset.current}px, 0); will-change: transform;"
      in:slide={{ duration: slideDuration }}
      out:slide={{ duration: slideDuration }}
    >
      <div
        class="sheet-handle-wrap"
      >
        <div
          class="sheet-handle"
        ></div>
      </div>
      <div
        class="sheet-title-row"
        id={`${id}-title`}
      >
        {@render title()}
        <button
          onclick={() => handleClose()}
          class="sheet-close"
          aria-label="close sheet"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            class="sheet-close-icon"
          >
            <path
              fill-rule="evenodd"
              d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.72 6.97a.75.75 0 1 0-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06L12 13.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L13.06 12l1.72-1.72a.75.75 0 1 0-1.06-1.06L12 10.94l-1.72-1.72Z"
              clip-rule="evenodd"
            />
          </svg>
        </button>
      </div>
      <div class="sheet-body">
        {@render body()}
      </div>
    </div>
  </div>
{/if}
