<script lang="ts">
  let { block = $bindable() } = $props();

  let editMode = $state(false);
</script>

<style>
  .geet-line { font-size: 1rem; text-align: center; padding: 0.5rem 0; width: 100%; border-bottom: 1px solid rgba(255,255,255,0.1); }
  .geet-btn-add { background: rgba(34,197,94,0.5); color: #000; border-radius: 0.375rem; padding: 0.25rem; cursor: pointer; border: none; }
  .geet-input { background: rgba(255,255,255,0.05); min-width: 70dvw; max-width: 80dvw; border: none; outline: none; box-shadow: 0 0 0 1px rgba(255,255,255,0.2); margin: 0 0.5rem; padding: 0.25rem; color: #fff; border-radius: 0.375rem; }
  .geet-btn-del { background: #ef4444; color: #000; border-radius: 0.375rem; padding: 0.25rem; cursor: pointer; border: none; }
</style>


<li
  class="geet-line"
  role="button"
  tabindex="0"
  onclick={() => (editMode = true)}
  onkeydown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      editMode = true;
    }
  }}
>
  <button class="geet-btn-add" onclick={(e) => e.stopPropagation()}>+</button>
  <button class="geet-btn-add" onclick={(e) => e.stopPropagation()}>dup</button>

  {#if editMode}
    <input
      type="text"
      placeholder="edit this line"
      class="geet-input"
      bind:value={block.content}
    />
  {:else}
    <span>{block.t != -1 ? block.t : ""}</span>{block.content}
  {/if}
  <button class="geet-btn-del" onclick={(e) => e.stopPropagation()}>delete</button>
</li>
