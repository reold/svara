<script lang="ts">
  import { decodeHtml } from "../../lib/text";

  import { onMount } from "svelte";
  import { ViewInfo } from "../../store.svelte";
  import { usePlayer } from "../../player.svelte";
  import { showToast } from "../../lib/toast.svelte";
  import ActionSheet from "../../components/ActionSheet.svelte";

  let open = $state(false);
  let track = $derived($ViewInfo.select.track ?? {});
  let meta = $derived(track?.meta ?? {});

  onMount(() => {
    const unsub = ViewInfo.subscribe((v) => {
      open = v.sheets.actions;
    });
    return unsub;
  });

  $effect(() => {
    $ViewInfo.sheets.actions = open;
  });

  const buzz = () => {
    try {
      navigator.vibrate?.(8);
    } catch {}
  };

  const handleAddToQueue = async () => {
    if (!track?.meta?.id) return;
    usePlayer.playback.appendQueue(track.meta, track.url);
    showToast("Added to queue:", meta.title ?? "Song", 1500, "check");
    buzz();
    open = false;
  };

  const handleAddToPlaylist = () => {
    if (!track?.meta?.id) return;
    buzz();
    open = false;
    $ViewInfo.sheets.actions = false;
    $ViewInfo.sheets.selectPlaylist = true;
  };

  const handleShare = async () => {
    const url = track?.perma_url ?? "";
    if (!url) {
      showToast("No share link", "", 1500, "check");
      open = false;
      return;
    }
    try {
      if (navigator.share) {
        await navigator.share({
          title: meta.title ?? "Song",
          text: `${meta.title ?? "Song"} — ${meta.artist ?? ""}`,
          url,
        });
        showToast("Shared", meta.title ?? "Song", 1500, "check");
      } else if (url) {
        await navigator.clipboard.writeText(url);
        showToast("Link copied", "", 1500, "check");
      }
    } catch {}
    open = false;
  };

  const handleOpenSource = () => {
    if (track?.perma_url) {
      try {
        const u = new URL(track.perma_url);
        if (u.protocol === "https:") window.open(u.href, "_blank", "noopener,noreferrer");
        else showToast("Invalid source link", "", 1500, "check");
      } catch {
        showToast("Invalid source link", "", 1500, "check");
      }
    } else {
      showToast("No source link", "", 1500, "check");
    }
    open = false;
  };
</script>

<ActionSheet bind:visible={open} id="track-actions">
  {#snippet body()}
    <div class="ta-wrap">
      <div class="ta-head">
        {#if meta.img}
          <img src={meta.img} alt="" class="ta-art" />
        {:else}
          <div class="ta-art ta-art-empty">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="ta-art-icon">
              <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
            </svg>
          </div>
        {/if}
        <div class="ta-head-text">
          <p class="ta-head-title">{decodeHtml(meta.title ?? "Song")}</p>
          <p class="ta-head-sub">{decodeHtml(meta.artist ?? "")}</p>
        </div>
      </div>

      <div class="ta-group">
        <button class="ta-row" onclick={handleAddToPlaylist}>
          <span class="ta-icon primary">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M3 6a1 1 0 0 1 1-1h10a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1Zm0 5a1 1 0 0 1 1-1h7a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1Zm0 5a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1Zm14-9a1 1 0 0 1 1 1v2.25h2.25a1 1 0 1 1 0 2H18V15a1 1 0 1 1-2 0v-2.75h-2.25a1 1 0 1 1 0-2H16V8a1 1 0 0 1 1-1Z" />
            </svg>
          </span>
          <span class="ta-label">Add to playlist</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="ta-chev">
            <path stroke-linecap="round" stroke-linejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
          </svg>
        </button>
        <button class="ta-row" onclick={handleAddToQueue}>
          <span class="ta-icon primary">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M3.75 5.25a.75.75 0 0 1 .75-.75h13.5a.75.75 0 0 1 0 1.5H4.5a.75.75 0 0 1-.75-.75Zm0 4.5a.75.75 0 0 1 .75-.75h13.5a.75.75 0 0 1 0 1.5H4.5a.75.75 0 0 1-.75-.75Zm0 4.5a.75.75 0 0 1 .75-.75h6a.75.75 0 0 1 0 1.5h-6a.75.75 0 0 1-.75-.75Zm12.72-.97a.75.75 0 0 0-1.06 1.06L16.94 16l-1.53 1.66a.75.75 0 1 0 1.1 1.02l2.06-2.25a.75.75 0 0 0 0-1.02l-2.06-2.13Z" />
            </svg>
          </span>
          <span class="ta-label">Add to queue</span>
        </button>
      </div>

      <div class="ta-group">
        <button class="ta-row" onclick={handleShare}>
          <span class="ta-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path fill-rule="evenodd" d="M11.47 2.47a.75.75 0 0 1 1.06 0l4.5 4.5a.75.75 0 0 1-1.06 1.06L12.75 4.81V15a.75.75 0 0 1-1.5 0V4.81L8.03 8.03a.75.75 0 0 1-1.06-1.06l4.5-4.5ZM4.5 12.75a.75.75 0 0 0-1.5 0v6A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75v-6a.75.75 0 0 0-1.5 0v6a.75.75 0 0 1-.75.75H5.25a.75.75 0 0 1-.75-.75v-6Z" clip-rule="evenodd" />
            </svg>
          </span>
          <span class="ta-label">Share</span>
        </button>
        <button class="ta-row" onclick={handleOpenSource}>
          <span class="ta-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path fill-rule="evenodd" d="M19.902 4.098a3.75 3.75 0 0 0-5.304 0l-4.5 4.5a3.75 3.75 0 0 0 1.035 6.037.75.75 0 0 1-.646 1.353 5.25 5.25 0 0 1-1.449-8.45l4.5-4.5a5.25 5.25 0 1 1 7.424 7.424l-1.757 1.757a.75.75 0 0 1-1.06-1.06l1.757-1.757a3.75 3.75 0 0 0 0-5.304Zm-7.389 4.267a.75.75 0 0 1 1-.353 5.25 5.25 0 0 1 1.449 8.45l-4.5 4.5a5.25 5.25 0 0 1-7.424-7.424l1.757-1.757a.75.75 0 0 1 1.06 1.06l-1.757 1.757a3.75 3.75 0 1 0 5.304 5.304l4.5-4.5a3.75 3.75 0 0 0-1.035-6.037.75.75 0 0 1-.354-1Z" clip-rule="evenodd" />
            </svg>
          </span>
          <span class="ta-label">Open song source</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="ta-chev">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H18v4.5M18 6l-7.5 7.5M7.5 5.25h-.75A2.25 2.25 0 0 0 4.5 7.5v9a2.25 2.25 0 0 0 2.25 2.25h9a2.25 2.25 0 0 0 2.25-2.25v-.75" />
          </svg>
        </button>
      </div>
    </div>
  {/snippet}
</ActionSheet>

<style>
  .ta-wrap { display: flex; flex-direction: column; gap: 0.65rem; padding: 0.25rem 0.85rem 0.25rem; color: #000; }
  :global(.dark) .ta-wrap { color: #fff; }
  .ta-head { display: flex; align-items: center; gap: 0.75rem; padding: 0.25rem 0.3rem 0.35rem; }
  .ta-art { width: 3.1rem; height: 3.1rem; flex: none; border-radius: 0.65rem; object-fit: cover; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18); }
  .ta-art-empty { display: grid; place-items: center; background: linear-gradient(135deg, #7c3aed, #a78bfa); color: #fff; }
  .ta-art-icon { width: 1.5rem; height: 1.5rem; }
  .ta-head-text { min-width: 0; display: flex; flex-direction: column; gap: 0.1rem; }
  .ta-head-title { font-size: 1rem; font-weight: 700; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .ta-head-sub { font-size: 0.85rem; color: rgba(0, 0, 0, 0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .ta-head-sub { color: rgba(255, 255, 255, 0.55); }
  .ta-group { display: flex; flex-direction: column; gap: 0.1rem; padding: 0.25rem; border-radius: 1.15rem; background: rgba(0, 0, 0, 0.035); }
  :global(.dark) .ta-group { background: rgba(255, 255, 255, 0.06); }
  .ta-row { width: 100%; min-height: 3.5rem; display: flex; align-items: center; gap: 0.8rem; padding: 0.45rem 0.65rem; border: none; border-radius: 0.9rem; background: transparent; color: inherit; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: background-color 150ms, transform 150ms; }
  .ta-row:active { background: rgba(0, 0, 0, 0.06); transform: scale(0.985); }
  :global(.dark) .ta-row:active { background: rgba(255, 255, 255, 0.08); }
  .ta-icon { width: 2.3rem; height: 2.3rem; flex: none; display: grid; place-items: center; border-radius: 999px; background: rgba(0, 0, 0, 0.07); color: #18181b; }
  .ta-icon svg { width: 1.15rem; height: 1.15rem; }
  :global(.dark) .ta-icon { background: rgba(255, 255, 255, 0.1); color: #f4f4f5; }
  .ta-icon.primary { background: rgba(124, 58, 237, 0.14); color: #7c3aed; }
  :global(.dark) .ta-icon.primary { background: rgba(139, 92, 246, 0.22); color: #a78bfa; }
  .ta-label { flex: 1; min-width: 0; font-size: 0.98rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ta-chev { width: 1.05rem; height: 1.05rem; flex: none; color: rgba(0, 0, 0, 0.35); }
  :global(.dark) .ta-chev { color: rgba(255, 255, 255, 0.35); }
</style>
