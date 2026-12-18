<script lang="ts">
  import { fly } from "svelte/transition";
  import { ViewInfo, TabEnum } from "../../store.svelte";

  let { tab, switchView } = $props();
</script>

<nav class="navbar" aria-label="primary navigation" transition:fly={{ duration: 500, y: 100 }}>
  {#each Object.keys(tab.views) as item}
    <button
      class="nav-btn {$ViewInfo.tab == item ? 'active' : ''}"
      aria-current={$ViewInfo.tab == item ? 'page' : undefined}
      onclick={() => {
        switchView(item as TabEnum);
      }}
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        class="nav-icon nav-icon-{item} {$ViewInfo.tab == item ? 'filled' : 'outlined'}"
      >
        {@html $ViewInfo.tab == item
          ? tab.views[item].path.selected
          : tab.views[item].path.default}
      </svg>
      {item}</button
    >
  {/each}
</nav>

<style>
  .navbar {
    height: 10dvh; font-size: 0.75rem; width: 100%;
    background: rgba(0,0,0,0.05);
    border-radius: 0.375rem 0.375rem 0 0;
    backdrop-filter: brightness(0.8) blur(8px);
    display: flex; flex-direction: row; align-items: flex-start; justify-content: center; overflow: hidden;
  }
  :global(.dark) .navbar { background: rgba(255,255,255,0.05); backdrop-filter: brightness(0.2) blur(8px); }
  .nav-btn { width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; background: transparent; border: none; cursor: pointer; color: #000; }
  :global(.dark) .nav-btn { color: #fff; }
  .nav-btn.active { color: #7c3aed; font-weight: 500; }
  :global(.dark) .nav-btn.active { color: #7c3aed; }
  .nav-icon { width: 2rem; height: 2rem; }
  .nav-icon.filled { fill: currentColor; }
  .nav-icon.outlined { stroke: currentColor; stroke-width: 1.5px; fill: none; }
</style>
