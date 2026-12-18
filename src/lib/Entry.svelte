<script lang="ts">
  import Sheet from "../components/Sheet.svelte";

  let { visible = $bindable(false) } = $props();

  let deferredPrompt: any = null;
  let canInstall = $state(false);
  let isIOS = $state(false);

  $effect(() => {
    if (typeof window === "undefined") return;
    isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const handler = (e: any) => {
      e.preventDefault();
      deferredPrompt = e;
      canInstall = true;
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  });

  async function install() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    canInstall = false;
    visible = false;
  }
</script>

<Sheet bind:visible id="entry">
  {#snippet title()}
    <h2 class="entry-title">Install Svara</h2>
  {/snippet}
  {#snippet body()}
    <p class="entry-text">
      Install Svara for a faster, app-like experience.
      <span class="entry-muted">
        <br />JioSaavn connection is in development.
      </span>
    </p>

    {#if canInstall}
      <button class="entry-btn primary" onclick={install}>Install</button>
    {:else if isIOS}
      <p class="entry-text">
        Tap Share, then "Add to Home Screen" to install.
      </p>
    {/if}

    <button
      class="entry-btn secondary"
      onclick={() => {
        window.location.href = "#dash";
      }}>continue as a guest</button
    >
  {/snippet}
</Sheet>

<style>
  .entry-title { width: 100%; text-align: center; place-content: center; font-size: 1.5rem; font-weight: 900; color: #000; }
  :global(.dark) .entry-title { color: #fff; }
  .entry-text { font-size: 1rem; color: #000; }
  :global(.dark) .entry-text { color: #fff; }
  .entry-muted { font-size: 0.875rem; color: rgba(0,0,0,0.8); }
  :global(.dark) .entry-muted { color: rgba(255,255,255,0.5); }
  .entry-btn { border-radius: 0.375rem; padding: 0.25rem 0.5rem; width: 95dvw; margin-top: 0.5rem; border: none; cursor: pointer; }
  .entry-btn.secondary { background: rgba(0,0,0,0.1); color: #000; }
  :global(.dark) .entry-btn.secondary { background: rgba(255,255,255,0.1); color: #fff; }
  .entry-btn.primary { background: #7c3aed; color: #fff; }
</style>