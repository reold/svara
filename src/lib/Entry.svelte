<script lang="ts">
  import Sheet from "../components/Sheet.svelte";

  let { visible = $bindable(false) } = $props();
</script>

<Sheet bind:visible id="entry">
  {#snippet title()}
    <h1 class="entry-title">Install Svara</h1>
  {/snippet}
  {#snippet body()}
    <p class="entry-text">
      Connect your music profiles to get your recommendations and listings.

      <span class="entry-muted">
        <br />Supported platforms include Spotify, JioSaavn. This feature is in
        development and might not work as expected right now.
      </span>
    </p>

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
</style>
