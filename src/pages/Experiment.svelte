<script lang="ts">
  import JamEntryExp from "./JAMEntryEXP.svelte";

  const playerInfo = $state({
    fetch: 0,
    t: 50,
    dur: 100,
  });

  let progressDrag = $state({
    initial: 0,
    current: 0,
    dragging: false,
    startX: 0,
    clientWidth: 0,
  });

  let jamType = $state("create");
  let roomUrl = $state("");

  let view = $state(false);

</script>

<svelte:head>
  <meta name="theme-color" content="#000" />
  <title>Experiment - Svara</title>
</svelte:head>

<style>
  .exp-text-white { color: #fff; }
  .exp-bg-white { background: #fff; color: #000; border: none; padding: 0.25rem 0.5rem; cursor: pointer; border-radius: 0.25rem; }
  .exp-progress-wrap { height: 2.5rem; display: flex; flex-direction: column; justify-content: center; width: min-content; margin: -0.75rem 0; }
  .exp-progress-track { min-height: 5px; width: 95dvw; background: rgba(0,0,0,0.05); border-radius: 9999px; overflow: hidden; position: relative; }
  :global(.dark) .exp-progress-track { background: rgba(255,255,255,0.05); }
  .exp-progress-fetch { height: 100%; background: rgba(0,0,0,0.2); position: absolute; }
  :global(.dark) .exp-progress-fetch { background: rgba(255,255,255,0.2); }
  .exp-progress-bar { height: 100%; background: #ef4444; position: absolute; z-index: 10; }
  :global(.dark) .exp-progress-bar { background: #7f1d1d; }
</style>


<p class="exp-text-white">
  Welcome to experiment page. Basic backend loaded for isolated sandbox.
</p>

<select name="jam type" id="jam-type" bind:value={jamType}>
  <option value="create">create</option>
  <option value="join">join</option>
</select>
{#if jamType == "join"}
  <input type="text" placeholder="room url" bind:value={roomUrl} />
{/if}
<button onclick={() => { try { if (jamType === 'join' && roomUrl) new URL(roomUrl); view = true; } catch { view = false; } }} class="exp-bg-white">continue</button>
{#if view}
  <JamEntryExp
    visible={true}
    info={jamType == "join"
      ? {
          create: false,
          roomId: (() => { try { return new URL(roomUrl).hash.split("#join")[1]; } catch { return ""; } })(),
        }
      : { create: true }}
  />
{/if}
<!-- info={{ create: false, roomId: "c07a2ac0-42e1-42a6-85a9-07c48bd7ef56" }} -->
<div
  class="exp-progress-wrap"
  onpointerdown={(e) => {
    progressDrag.dragging = true;
    progressDrag.startX = e.clientX;
    progressDrag.initial = playerInfo.t / playerInfo.dur;
  }}
  onpointermove={(e) => {
    if (!progressDrag.dragging) return;

    const dx = e.clientX - progressDrag.startX;
    progressDrag.current = Math.min(
      Math.max(progressDrag.initial + dx / progressDrag.clientWidth, 0),
      1
    );
  }}
  onpointerup={(e) => {
    progressDrag.dragging = false;
    playerInfo.t = progressDrag.current * playerInfo.dur;
  }}
  role="progressbar"
>
  <div
    class="exp-progress-track"
    bind:clientWidth={progressDrag.clientWidth}
  >
    {#if playerInfo.fetch != 0}
      <div
        class="exp-progress-fetch"
        style="width: {playerInfo.fetch}%;"
      ></div>
    {/if}
    <div
      class="exp-progress-bar"
      style="width: {progressDrag.dragging
        ? progressDrag.current * 100
        : (playerInfo.t / playerInfo.dur) * 100}%;"
    ></div>
  </div>
</div>
