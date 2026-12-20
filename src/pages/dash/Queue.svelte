<script lang="ts">
  import { decodeHtml } from "../../lib/text";

  import { onMount } from "svelte";
  import { ViewInfo } from "../../store.svelte";
  import { usePlayer } from "../../player.svelte";
  import Sheet from "../../components/Sheet.svelte";

  let open = $state(false);
  onMount(() => {
    const unsub = ViewInfo.subscribe((v) => { open = v.sheets.queue; });
    return unsub;
  });

  $effect(() => {
    if (!open && $ViewInfo.sheets.queue) {
      ViewInfo.update((v) => ({ ...v, sheets: { ...v.sheets, queue: false } }));
    }
  });

  const close = () => {
    $ViewInfo.sheets.queue = false;
  };
</script>

<Sheet bind:visible={open} id="queue">
  {#snippet title()}
    <span class="q-title">Queue</span>
  {/snippet}
  {#snippet body()}
    <div class="q-body">
      {#if usePlayer.info.queue.length === 0}
        <p class="q-empty">The queue is empty. Add songs from Search or a playlist.</p>
      {:else}
        <p class="q-hint">Use the arrow buttons to reorder, or remove a track from the queue.</p>
        <ul class="q-list">
          {#each usePlayer.info.queue as track, i (i)}
            <li class="q-row {i === usePlayer.info.qi ? 'current' : ''}" aria-current={i === usePlayer.info.qi ? 'true' : undefined}>
              <span class="q-index">
                {#if i === usePlayer.info.qi}
                  <span class="q-playing" role="img" aria-label="now playing">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M8 5.14v13.72a.75.75 0 0 0 1.14.64l10.9-6.86a.75.75 0 0 0 0-1.28L9.14 4.5A.75.75 0 0 0 8 5.14Z" />
                    </svg>
                  </span>
                {:else}
                  {i + 1}
                {/if}
              </span>
              {#if track.meta?.img}
                <img src={track.meta.img} alt="" class="q-cover" loading="lazy" />
              {/if}
              <div class="q-info">
                <p class="q-name">{decodeHtml(track.meta?.title || "Unknown track")}</p>
                <p class="q-artist">{decodeHtml(track.meta?.artist || "")}</p>
              </div>
              <div class="q-actions">
                <button
                  class="q-icon-btn"
                  aria-label="move up"
                  disabled={i === 0}
                  onclick={() => usePlayer.playback.moveInQueue(i, i - 1)}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </button>
                <button
                  class="q-icon-btn"
                  aria-label="move down"
                  disabled={i === usePlayer.info.queue.length - 1}
                  onclick={() => usePlayer.playback.moveInQueue(i, i + 1)}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 5v14M5 12l7 7 7-7" />
                  </svg>
                </button>
                <button
                  class="q-icon-btn remove"
                  aria-label="remove from queue"
                  onclick={() => usePlayer.playback.removeFromQueue(i)}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
      <button class="q-done" onclick={close}>Done</button>
    </div>
  {/snippet}
</Sheet>

<style>
  .q-title { font-size: 1.125rem; font-weight: 700; }
  .q-body { width: 100%; display: flex; flex-direction: column; gap: 0.75rem; color: #000; }
  :global(.dark) .q-body { color: #fff; }
  .q-hint, .q-empty { font-size: 0.8125rem; color: rgba(0,0,0,0.55); text-align: center; }
  :global(.dark) .q-hint, :global(.dark) .q-empty { color: rgba(255,255,255,0.55); }
  .q-list { display: flex; flex-direction: column; gap: 0.25rem; overflow-y: auto; max-height: 55dvh; }
  .q-row { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.25rem; border-bottom: 1px solid rgba(0,0,0,0.1); }
  :global(.dark) .q-row { border-bottom-color: rgba(255,255,255,0.1); }
  .q-row.current { background: rgba(124,58,237,0.08); border-radius: 0.5rem; }
  .q-index { width: 1.25rem; text-align: center; font-size: 0.75rem; color: rgba(0,0,0,0.58); flex-shrink: 0; }
  :global(.dark) .q-index { color: rgba(255,255,255,0.5); }
  .q-playing { display: inline-grid; place-items: center; color: #7c3aed; }
  .q-playing svg { width: 0.8rem; height: 0.8rem; display: block; }
  .q-cover { width: 2.25rem; height: 2.25rem; border-radius: 0.4rem; object-fit: cover; flex-shrink: 0; }
  .q-info { min-width: 0; flex: 1; display: flex; flex-direction: column; }
  .q-name { font-size: 0.875rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .q-artist { font-size: 0.75rem; color: rgba(0,0,0,0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .q-artist { color: rgba(255,255,255,0.55); }
  .q-actions { display: flex; gap: 0.25rem; flex-shrink: 0; }
  .q-icon-btn { width: 1.9rem; height: 1.9rem; padding: 0; display: grid; place-items: center; border-radius: 999px; border: none; background: rgba(0,0,0,0.06); color: inherit; font-size: 0.95rem; cursor: pointer; }
  .q-icon-btn svg { width: 1rem; height: 1rem; display: block; }
  :global(.dark) .q-icon-btn { background: rgba(255,255,255,0.1); }
  .q-icon-btn:disabled { opacity: 0.3; cursor: default; }
  .q-icon-btn.remove { color: #ef4444; }
  :global(.dark) .q-icon-btn.remove { color: #f87171; }
  .q-done { margin-top: 0.25rem; padding: 0.5rem; border-radius: 0.375rem; background: rgba(0,0,0,0.1); border: none; cursor: pointer; color: inherit; width: 100%; }
  :global(.dark) .q-done { background: rgba(255,255,255,0.1); }
</style>
