<script lang="ts">
  import { onMount } from "svelte";
  import GeetLine from "../lib/GeetLine.svelte";

  onMount(() => {
    const tempCSource = JSON.parse(localStorage.getItem("temp") ?? "null");

    if (tempCSource) {
      cSource = tempCSource;
    }
  });

  let cSource: { content: string; t: number }[] = $state([]);
  let helpers = $state({
    rawLyrics: ``,
    parseRawLyrics: () => {
      cSource = helpers.rawLyrics
        .split("\n")
        .map((line) => {
          return { content: line.trim(), t: -1 };
        })
        .filter((block) => {
          return block.content.length > 0;
        });

      localStorage.setItem("temp", JSON.stringify(cSource));
    },
  });
</script>

<style>
  .geet-title { padding: 10px 0 0 0.5rem; background: #7c3aed; font-weight: 900; }
  .geet-btn { background: rgba(255,255,255,0.1); color: #60a5fa; border: none; padding: 0.25rem 0.5rem; cursor: pointer; border-radius: 0.25rem; }
  .geet-root { display: flex; flex-direction: column; gap: 0.25rem; align-items: center; background: rgba(255,255,255,0.1); color: #fff; }
  .geet-card { position: relative; background: rgba(139,92,246,0.75); max-height: 90dvh; width: 100%; }
  .geet-ol { max-height: 90dvh; overflow: auto; position: relative; padding-bottom: 10dvh; list-style: decimal; }
  .geet-fade { position: absolute; background: linear-gradient(to bottom, rgba(0,0,0,0), #000); width: 100%; height: 10dvh; bottom: 0; left: 0; pointer-events: none; }
</style>


<svelte:head>
  <title>Geet Builder - Svara</title>
</svelte:head>

<h1 class="geet-title">Geet Builder (Standalone)</h1>
{#if cSource.length == 0}
  <textarea
    placeholder="enter raw lyrics to start with"
    bind:value={helpers.rawLyrics}
  ></textarea>
  <button class="geet-btn" onclick={helpers.parseRawLyrics}
    >continue</button
  >
{/if}
<div class="geet-root">
  <div class="geet-card">
    <ol class="geet-ol">
      {#each cSource as block, bi}
        <GeetLine bind:block={cSource[bi]}></GeetLine>
      {/each}
    </ol>
    <div
      class="geet-fade"
    ></div>
  </div>
</div>
