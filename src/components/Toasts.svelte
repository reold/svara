<script lang="ts">
  import { decodeHtml } from "../lib/text";

  import { fly } from "svelte/transition";
  import { toasts } from "../lib/toast.svelte";
</script>

<div class="toast-stack" aria-live="polite" aria-atomic="false">
  {#each $toasts as toast (toast.id)}
    <div
      class="toast"
      in:fly={{ y: 20, duration: 200 }}
      out:fly={{ y: 12, duration: 160 }}
    >
      {#if toast.icon}
        <span class="toast-icon">
          {#if toast.icon === "check"}
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
              <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
            </svg>
          {:else if toast.icon === "play"}
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5.5v13l11-6.5-11-6.5Z" />
            </svg>
          {:else if toast.icon === "shuffle"}
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22m-4-4 4 4-4 4M2 6h1.9c1.5 0 2.9.9 3.6 2.2M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8M18 14l4 4-4 4" />
            </svg>
          {/if}
        </span>
      {/if}
      <div class="toast-content">
        {decodeHtml(toast.content)}
        {#if toast.emphasis}
          <i>{decodeHtml(toast.emphasis)}</i>
        {/if}
      </div>
    </div>
  {/each}
</div>

<style>
  .toast-stack {
    position: fixed;
    left: 50%;
    bottom: calc(1.15rem + env(safe-area-inset-bottom));
    transform: translateX(-50%);
    width: max-content;
    max-width: min(92dvw, 420px);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    z-index: 100000;
    pointer-events: none;
  }

  .toast {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 0.45rem;
    max-width: 100%;
    padding: 0.6rem 0.95rem;
    border-radius: 999px;
    background: rgba(24, 24, 27, 0.9);
    color: #fff;
    backdrop-filter: blur(16px) saturate(1.3);
    -webkit-backdrop-filter: blur(16px) saturate(1.3);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  :global(.dark) .toast {
    background: rgba(39, 39, 42, 0.92);
    border-color: rgba(255, 255, 255, 0.12);
  }

  .toast-icon {
    flex: none;
    width: 1.2rem;
    height: 1.2rem;
    display: grid;
    place-items: center;
    border-radius: 999px;
    background: #7c3aed;
    color: #fff;
  }

  :global(.dark) .toast-icon {
    background: #8b5cf6;
  }

  .toast-icon svg {
    width: 0.75rem;
    height: 0.75rem;
  }

  .toast-content {
    min-width: 0;
    font-size: 0.85rem;
    font-weight: 500;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .toast-content :global(i) {
    font-style: normal;
    font-weight: 700;
  }
</style>
