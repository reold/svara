<script lang="ts">
  let {
    content,
    color,
    secondary = color,
    image = "",
    time = $bindable(0),
    handleSeek,
    loading = false,
  }: {
    content: { time: number; text: string }[];
    time: number;
    color: string;
    secondary?: string;
    image?: string;
    handleSeek: (time: number) => void;
    loading?: boolean;
  } = $props();

  let prevColor = $state(color);
  let prevSecondary = $state(secondary);
  let fading = $state(false);
  let fadeTimer: ReturnType<typeof setTimeout> | null = null;

  $effect(() => {
    if (color === prevColor && secondary === prevSecondary) return;
    fading = true;
    if (fadeTimer) clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => {
      prevColor = color;
      prevSecondary = secondary;
      fading = false;
    }, 4000);
  });

  let previousLyricEle = $state();
  let container = $state({} as HTMLUListElement);
  let immersive = $state(false);
  let scrollTop = $state(0);
  let prevActiveIndex = $state(-1);

  let activeIndex = $derived(
    content.findIndex(
      (block, i) =>
        time >= block.time &&
        time < (content[i + 1]?.time ?? Number.POSITIVE_INFINITY),
    ),
  );

  $effect(() => {
    if (immersive) return;
    if (activeIndex === prevActiveIndex) return;
    prevActiveIndex = activeIndex;
    time;
    const lyricEle = document.getElementById("current-lyric");

    if (previousLyricEle == lyricEle) return;
    if (!lyricEle) return;

    if (
      Math.abs(
        lyricEle.getBoundingClientRect().y -
          container.clientTop -
          container.clientHeight / 2,
      ) < 250
    ) {
      lyricEle.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }

    previousLyricEle = lyricEle;
  });

  function lineStyle(i: number) {
    const d = activeIndex < 0 ? 99 : Math.abs(i - activeIndex);
    if (d === 0) return "opacity: 1; filter: none; transform: scale(1.04);";
    if (d === 1)
      return "opacity: 0.58; filter: blur(0.4px); transform: scale(1);";
    if (d === 2)
      return "opacity: 0.4; filter: blur(0.9px); transform: scale(0.98);";
    return "opacity: 0.28; filter: blur(1.6px); transform: scale(0.96);";
  }
</script>

<div class="lyrics-panel {immersive ? 'immersive' : ''}">
  <div class="lyrics-backdrop" class:fading>
    <div class="lyrics-layer layer-old" style="--lyr-color: {prevColor}; --lyr-secondary: {prevSecondary};">
      {#if image}
        <div class="lyrics-art" style:background-image="url('{image}')"></div>
      {/if}
      <div class="lyrics-tint"></div>
    </div>
    <div class="lyrics-layer layer-new" style="--lyr-color: {color}; --lyr-secondary: {secondary};">
      {#if image}
        <div class="lyrics-art" style:background-image="url('{image}')"></div>
      {/if}
      <div class="lyrics-tint"></div>
    </div>
  </div>

  <h2 class="lyrics-title">
    Lyrics <span class="powered-badge">Powered by LRCLIB</span>
  </h2>

  {#if immersive}
    <button class="lyrics-close" onclick={() => (immersive = false)} aria-label="exit immersive">✕</button>
  {/if}
  <ul class="lyrics-list" bind:this={container} onscroll={() => { if (!immersive) { immersive = true; } scrollTop = container.scrollTop; }}>
    {#each content as block, bi (bi)}
      {@const isCurrent = bi === activeIndex}
      <li class="lyric-item" aria-current={isCurrent ? 'true' : undefined} style={lineStyle(bi)}>
        <button
          class="lyric-btn"
          id={isCurrent ? "current-lyric" : ""}
          onclick={() => {
            handleSeek(block.time);
          }}>{block.text}</button
        >
      </li>
    {:else}
      <li class="lyric-empty">
        {#if loading}
          <span class="lyric-spinner" aria-label="loading lyrics"></span>
        {:else}
          Currently not available. You can contribute lyrics through
          <a class="lyric-link" href="https://lrclib.net/" target="_blank">LRCLIB</a>
        {/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .lyrics-panel { position: relative; width: 95dvw; height: fit-content; padding: 0.5rem 0.5rem 0; border-radius: 0.5rem 0.5rem 0 0; overflow: hidden; margin-top: 1.25rem; isolation: isolate; }
  .lyrics-panel.immersive { position: fixed; inset: 0; width: 100dvw; height: 100dvh; border-radius: 0; margin: 0; z-index: 60; overflow: auto; }
  .lyrics-close { position: fixed; top: 1rem; right: 1rem; z-index: 61; border: none; background: rgba(0,0,0,0.4); color: #fff; border-radius: 999px; width: 2rem; height: 2rem; cursor: pointer; }
  @property --lyr-color { syntax: "<color>"; inherits: true; initial-value: #7008e7; }
  @property --lyr-secondary { syntax: "<color>"; inherits: true; initial-value: #7008e7; }
  .lyrics-backdrop { position: absolute; inset: 0; z-index: -1; overflow: hidden; }
  .lyrics-layer { position: absolute; inset: 0; overflow: hidden; background-color: var(--lyr-color); }
  .lyrics-art { position: absolute; inset: -20%; background-size: cover; background-position: center; filter: blur(28px) saturate(1.3); transform: scale(1.1); opacity: 0.75; }
  .lyrics-tint { position: absolute; inset: 0; background: linear-gradient(180deg, color-mix(in srgb, var(--lyr-secondary) 80%, transparent), color-mix(in srgb, var(--lyr-color) 95%, transparent)); }
  .layer-old { opacity: 0; }
  .layer-new { opacity: 1; }
  .lyrics-backdrop.fading .layer-old { animation: lyrFadeOut 4s ease forwards; }
  .lyrics-backdrop.fading .layer-new { animation: lyrFadeIn 4s ease forwards; }
  @keyframes lyrFadeOut { from { opacity: 1; } to { opacity: 0; } }
  @keyframes lyrFadeIn { from { opacity: 0; } to { opacity: 1; } }
  .lyrics-title { position: relative; font-size: 1.25rem; }
  .powered-badge { font-size: 0.5rem; color: rgba(0,0,0,0.8); background: rgba(0,0,0,0.05); padding: 0.125rem; border-radius: 0.125rem; }
  :global(.dark) .powered-badge { color: rgba(255,255,255,0.8); background: rgba(255,255,255,0.05); }
  .lyrics-list { position: relative; max-height: 75dvh; padding: 0 0.75rem; display: flex; flex-direction: column; gap: 0.65rem; overflow-y: auto; overflow-x: hidden; padding-top: 1.25rem; padding-bottom: 1.25rem;
    -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%);
    mask-image: linear-gradient(to bottom, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%); }
  .lyric-item { transition: opacity 320ms ease, filter 320ms ease, transform 320ms ease; will-change: opacity, filter, transform; }
  .lyric-btn { margin: 0; padding: 0; text-align: center; color: inherit; line-height: 1.5; font-size: clamp(1.5rem, 6.6dvw, 1.9rem); font-weight: 600; background: transparent; border: none; cursor: pointer; width: 100%; overflow-wrap: anywhere; }
  .lyric-empty { color: rgba(0,0,0,0.8); text-align: center; min-height: 40dvh; display: flex; align-items: center; justify-content: center; gap: 0.5rem; }
  :global(.dark) .lyric-empty { color: rgba(255,255,255,0.5); }
  .lyric-spinner { width: 2rem; height: 2rem; border: 3px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: lyric-spin 0.8s linear infinite; }
  @keyframes lyric-spin { to { transform: rotate(360deg); } }
  .lyric-link { color: #2563eb; }
  :global(.dark) .lyric-link { color: #60a5fa; }
  .lyric-link::after { content: " ↗"; }
</style>
