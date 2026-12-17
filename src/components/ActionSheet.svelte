<script lang="ts">
  import { onMount } from "svelte";
  import { fade, fly } from "svelte/transition";
  import { registerModal } from "../App.svelte";

  let { visible = $bindable(false), id, title = undefined, body } = $props();

  let previousVisible = $state(false);
  let dragY = $state(0);
  let dragging = $state(false);
  let startY = 0;
  let scrollAtStart = 0;
  let panel: HTMLDivElement | undefined = $state();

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
  });

  function onTouchStart(e: TouchEvent) {
    startY = e.touches[0].clientY;
    scrollAtStart = panel?.scrollTop ?? 0;
    dragging = false;
  }

  function onTouchMove(e: TouchEvent) {
    const dy = e.touches[0].clientY - startY;
    if (scrollAtStart > 0 && !dragging) return;
    if (dy > 0) {
      dragging = true;
      dragY = dy;
    }
  }

  function onTouchEnd() {
    if (!dragging) return;
    if (dragY > 110) close();
    dragY = 0;
    dragging = false;
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === "Escape" && visible) close();
  }}
/>

{#if visible}
  <div
    class="as-overlay"
    data-sheet={id}
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget) close();
    }}
  >
    <div
      bind:this={panel}
      class="as-panel"
      role="dialog"
      aria-modal="true"
      in:fly={{ y: 56, duration: 280, opacity: 0.4 }}
      out:fly={{ y: 56, duration: 180, opacity: 0.4 }}
      style={dragging ? `transform: translateY(${dragY}px); transition: none;` : ""}
      ontouchstart={onTouchStart}
      ontouchmove={onTouchMove}
      ontouchend={onTouchEnd}
    >
      <div class="as-grabber-wrap">
        <div class="as-grabber"></div>
      </div>
      {#if title}
        {@render title()}
      {/if}
      <div class="as-body">
        {@render body()}
      </div>
    </div>
  </div>
{/if}

<style>
  .as-overlay {
    position: absolute;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    background: rgba(0, 0, 0, 0.4);
    backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px);
  }
  .as-panel {
    width: 100%;
    max-width: 560px;
    max-height: 88dvh;
    display: flex;
    flex-direction: column;
    background: rgba(255, 255, 255, 0.9);
    backdrop-filter: blur(28px) saturate(1.4);
    -webkit-backdrop-filter: blur(28px) saturate(1.4);
    border-radius: 1.5rem 1.5rem 0 0;
    border-top: 1px solid rgba(255, 255, 255, 0.7);
    box-shadow: 0 -12px 48px rgba(0, 0, 0, 0.22);
    padding-bottom: max(env(safe-area-inset-bottom), 0.75rem);
    will-change: transform;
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
  }
</style>
