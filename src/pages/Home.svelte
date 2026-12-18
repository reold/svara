<script lang="ts">
  import Entry from "../lib/Entry.svelte";
  import EntryInfoExp from "../lib/EntryInfoEXP.svelte";
  import SvaraLogo from "../lib/SvaraLogo.svelte";

  let visible = $state(false);
  let mainEle: HTMLElement;
</script>

<svelte:head>
  <meta name="theme-color" content="#000" />
  <!-- content={visible || infoVisible ? "#4d0a26" : "#be185d"} -->

  <title>Get Started - Svara</title>
</svelte:head>
<main class="home-main" bind:this={mainEle}>
  <div class="home-hero">
    <div class="logo-row">
      <SvaraLogo class="logo" />
      <h1 class="title">Svara.</h1>
    </div>
    <h2 class="subtitle">
      Blazingly performant, light-weight, feature loaded music application for
      all your needs.
    </h2>
    <div class="btn-row">
      <button class="btn-install" onclick={() => (visible = true)}>install</button>
      <button
        class="btn-more"
        onclick={() => {
          mainEle.scrollTo({ behavior: "smooth", top: mainEle.clientHeight });
        }}>read more</button
      >
    </div>
    <p class="footnote">
      Built by <a href="https://github.com/reold" target="_blank" class="footnote-link">@reold</a>.
      <i>Performance is key.</i>
    </p>
    <Entry bind:visible></Entry>
  </div>
  <EntryInfoExp />
</main>

<style>
  .home-main { width: 100%; height: 100dvh; overflow-y: auto; }
  .home-hero {
    width: 100%; height: 100dvh;
    background: linear-gradient(to bottom, #fff, #7c3aed);
    color: #fff;
    overflow: hidden;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 10px 1.25rem 0;
  }
  :global(.dark) .home-hero { background: linear-gradient(to bottom, #000, #581c87); }
  .logo-row { display: flex; flex-direction: row; align-items: center; justify-content: center; gap: 0.5rem; }
  :global(.logo) { height: 5em; aspect-ratio: 1; margin-bottom: -1ch; }
  .title {
    font-size: 5em; font-weight: 900;
    background: linear-gradient(to bottom, #000, #c4b5fd);
    -webkit-background-clip: text; background-clip: text; color: transparent;
  }
  :global(.dark) .title { background: linear-gradient(to bottom, #c4b5fd, #000); -webkit-background-clip: text; background-clip: text; }
  .subtitle { margin-top: -1ch; text-align: center; color: #000; }
  :global(.dark) .subtitle { color: #fff; }
  .btn-row { display: flex; flex-direction: row; gap: 0.5rem; margin-top: 1ch; }
  .btn-install { background: #4ade80; color: #000; border-radius: 0.375rem; margin-top: 5ch; font-weight: 600; padding: 0.25rem 0.75rem; border: none; cursor: pointer; }
  .btn-more { background: rgba(0,0,0,0.58); color: #60a5fa; border-radius: 0.375rem; margin-top: 5ch; font-weight: 600; padding: 0.25rem 0.75rem; border: none; cursor: pointer; }
  :global(.dark) .btn-more { background: rgba(0,0,0,0.58); color: #60a5fa; }
  .footnote {
    font-family: ui-monospace, monospace; width: 100%; font-size: 0.875rem; text-align: center;
    position: absolute; bottom: 0; color: #f4f4f5;
    text-shadow: 1px 1px 0 rgba(0,0,0,1);
    backdrop-filter: blur(2px);
  }
  .footnote-link { color: #2563eb; font-weight: 900; }
  :global(.dark) .footnote-link { color: #60a5fa; }
  .footnote-link::after { content: " ↗"; }
</style>
