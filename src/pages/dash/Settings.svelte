<script lang="ts">
  import { TabEnum, ViewInfo } from "../../store.svelte";
  import { config } from "../../storage.svelte";
  import { showToast } from "../../lib/toast.svelte";
  import { useNotifications } from "../../notifications.svelte";
  import { APP_VERSION, BUILD_TIME } from "../../version";
  import { CogSolid } from "flowbite-svelte-icons";

  const notificationsEnabled = $derived(
    $config.preferences?.notifications ?? false,
  );

  const buildLabel = (() => {
    try {
      return new Date(BUILD_TIME).toLocaleString();
    } catch {
      return "";
    }
  })();

  const toggleNotifications = async (event: Event) => {
    const on = (event.currentTarget as HTMLInputElement).checked;
    setNotificationsPref(on);

    if (on) {
      const ok = await useNotifications.enable();
      if (!ok) {
        setNotificationsPref(false);
        showToast("Notifications need browser permission and support.");
      } else {
        showToast("Notifications enabled.");
      }
    } else {
      await useNotifications.disable();
      showToast("Notifications disabled.");
    }
  };

  const setNotificationsPref = (value: boolean) => {
    config.update((prev) => ({
      ...prev,
      preferences: { ...(prev.preferences ?? { notifications: false }), notifications: value },
    }));
  };

  let forceUpdating = $state(false);

  const forceUpdate = async () => {
    if (forceUpdating) return;
    forceUpdating = true;
    showToast("Checking for the latest version…");
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch {
      /* still reload */
    }
    const url = new URL(window.location.href);
    url.searchParams.set("v", String(Date.now()));
    window.location.replace(url.toString());
  };
</script>

<div class="settings" style="display: {$ViewInfo.tab == TabEnum.settings ? 'flex' : 'none'};">
  <header class="settings-head">
    <span class="title-row">
      <CogSolid class="cog-icon" />
      <span class="settings-title">Settings</span>
    </span>
    <p class="settings-sub">Preferences, connections and app info</p>
  </header>

  <div class="settings-scroll no-scrollbar">
    <section class="section">
      <p class="section-label">Notifications</p>
      <div class="card toggle-card">
        <div class="row-main">
          <span class="row-icon notif-icon" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path fill-rule="evenodd" d="M5.25 9a6.75 6.75 0 0 1 13.5 0v.75c0 2.123.8 4.057 2.118 5.52a.75.75 0 0 1-.297 1.206c-1.544.57-3.16.99-4.831 1.243a3.75 3.75 0 1 1-7.48 0 24.585 24.585 0 0 1-4.831-1.244.75.75 0 0 1-.298-1.205A8.217 8.217 0 0 0 5.25 9.75V9Zm4.502 8.9a2.25 2.25 0 1 0 4.496 0 25.057 25.057 0 0 1-4.496 0Z" clip-rule="evenodd" />
            </svg>
          </span>
          <div class="row-text">
            <p class="row-title">Push notifications</p>
            <p class="row-desc">Get updates from Reold Services on this device</p>
          </div>
          <label class="switch" aria-label="Toggle push notifications">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onchange={toggleNotifications}
            />
            <span class="slider"></span>
          </label>
        </div>
      </div>
    </section>

    <section class="section">
      <p class="section-label">Interactives</p>
      <div class="card">
        <button class="row-btn" onclick={() => { $ViewInfo.sheets.jam = true; }}>
          <span class="row-icon jam-icon" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path fill-rule="evenodd" d="M9 4.5a.75.75 0 0 1 .721.544l.813 2.846a3.75 3.75 0 0 0 2.576 2.576l2.846.813a.75.75 0 0 1 0 1.442l-2.846.813a3.75 3.75 0 0 0-2.576 2.576l-.813 2.846a.75.75 0 0 1-1.442 0l-.813-2.846a3.75 3.75 0 0 0-2.576-2.576l-2.846-.813a.75.75 0 0 1 0-1.442l2.846-.813A3.75 3.75 0 0 0 7.466 7.89l.813-2.846A.75.75 0 0 1 9 4.5ZM18 1.5a.75.75 0 0 1 .728.568l.258 1.036c.236.94.97 1.674 1.91 1.91l1.036.258a.75.75 0 0 1 0 1.456l-1.036.258c-.94.236-1.674.97-1.91 1.91l-.258 1.036a.75.75 0 0 1-1.456 0l-.258-1.036a2.625 2.625 0 0 0-1.91-1.91l-1.036-.258a.75.75 0 0 1 0-1.456l1.036-.258a2.625 2.625 0 0 0 1.91-1.91l.258-1.036A.75.75 0 0 1 18 1.5ZM16.5 15a.75.75 0 0 1 .712.513l.394 1.183c.15.447.5.799.948.948l1.183.395a.75.75 0 0 1 0 1.422l-1.183.395c-.447.15-.799.5-.948.948l-.395 1.183a.75.75 0 0 1-1.422 0l-.395-1.183a1.5 1.5 0 0 0-.948-.948l-1.183-.395a.75.75 0 0 1 0-1.422l1.183-.395c.447-.15.799-.5.948-.948l.395-1.183A.75.75 0 0 1 16.5 15Z" clip-rule="evenodd" />
            </svg>
          </span>
          <div class="row-text">
            <p class="row-title">JAM</p>
            <p class="row-desc">Listen together with friends</p>
          </div>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
      </div>
    </section>

    <section class="section">
      <p class="section-label">Integrations</p>
      <div class="card">
        <button class="row-btn" onclick={() => { window.location.hash = "#auth"; }}>
          <span class="row-icon jio-icon" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
              <path fill="#FFFFFF" d="M13.8,25.1c-0.6-1-1.4-1.9-2.4-2.5s-2-1.1-3.2-1.4H8.2c-0.1,0-0.2,0-0.3,0.1c-0.1,0.1-0.1,0.2-0.1,0.3c0,0.1,0,0.2,0.1,0.2c1.3,1.9,3.3,3.3,5.5,3.9h0.1c0.1,0,0.1,0,0.2,0c0,0,0.1,0,0.1-0.1c0,0,0.1-0.1,0.1-0.1c0,0,0-0.1,0-0.2C13.9,25.2,13.9,25.1,13.8,25.1L13.8,25.1z" />
              <path fill="#FFFFFF" d="M25.6,13.3c0,0,0-0.1,0-0.1c-0.5-1.8-1.5-3.4-2.9-4.6c-1.4-1.2-3-2.1-4.8-2.4h-0.1c-0.1,0-0.2,0-0.3,0.1c-0.1,0.1-0.1,0.2-0.1,0.3v0.1c0.9,5.5,0.3,11.1-1.7,16.3c0,0.1-0.1,0.1-0.1,0.2s-0.1,0.1-0.2,0.1c-0.1,0-0.1,0-0.2,0c0,0-0.1,0-0.1-0.1c0,0-0.1-0.1-0.1-0.1c0,0,0-0.1,0-0.2c0,0-0.1-0.7-0.1-1c-0.6-4.8-2-9.4-4.3-13.7c0-0.1-0.1-0.1-0.1-0.1c0,0-0.1-0.1-0.1-0.1s-0.1,0-0.2,0C10.1,8,10.1,8,10,8l0,0c-1.4,1.1-2.5,2.5-3.2,4.2c0,0.1,0,0.2,0,0.3c0,0.1,0.1,0.2,0.2,0.2c2.2,1.4,4,3.2,5.3,5.5c1.3,2.2,2,4.8,2.1,7.3c0,0.1,0,0.2,0.1,0.3c0.1,0.1,0.2,0.1,0.2,0.1c0.2,0,0.5,0.1,0.7,0.1c0.1,0,0.2,0,0.3-0.1c0.1-0.1,0.1-0.1,0.1-0.2c0.5-2.6,1.6-5.1,3.3-7.2c1.7-2.1,3.8-3.7,6.3-4.8c0.1,0,0.1-0.1,0.2-0.1C25.6,13.4,25.6,13.4,25.6,13.3z" />
              <path fill="#FFFFFF" d="M24.7,20.9c0-0.1,0-0.2-0.1-0.3c-0.1-0.1-0.2-0.1-0.3-0.1h-0.1c-3.1,0.7-5.9,2.4-7.9,4.8c-0.1,0.1-0.1,0.2-0.1,0.3c0,0.1,0,0.2,0.1,0.3c0.1,0.1,0.2,0.1,0.3,0.1l0,0c1.6-0.1,3.2-0.6,4.6-1.4s2.6-2,3.4-3.4C24.7,21.1,24.7,21,24.7,20.9L24.7,20.9z" />
            </svg>
          </span>
          <div class="row-text">
            <p class="row-title">JioSaavn</p>
            <p class="row-desc">
              {$config.connections.jiosaavn.active
                ? "Connected"
                : "Search and stream your music"}
            </p>
          </div>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
        <div class="divider"></div>
        <button class="row-btn" onclick={() => { showToast("Spotify is not connected yet."); }}>
          <span class="row-icon spotify-icon" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.55 14.42a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.16a.75.75 0 1 1-.33-1.46c4.57-1.04 8.52-.59 11.66 1.34.36.22.47.69.25 1.03Zm1.2-2.86a.94.94 0 0 1-1.29.31c-3.22-1.98-8.13-2.56-11.95-1.4a.94.94 0 1 1-.54-1.8c4.36-1.32 9.76-.68 13.48 1.6.44.27.58.85.3 1.29Zm.11-2.97C14.06 8.3 7.84 8.07 4.66 9.04a1.12 1.12 0 1 1-.65-2.15c3.66-1.12 10.55-.85 14.73 1.63a1.12 1.12 0 0 1-1.15 1.93Z" />
            </svg>
          </span>
          <div class="row-text">
            <p class="row-title">Spotify</p>
            <p class="row-desc">Not connected</p>
          </div>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
      </div>
    </section>

    <section class="section">
      <p class="section-label">About</p>
      <div class="card about-card">
        <div class="about-top">
          <p class="about-version">Svara v{APP_VERSION}</p>
          <button
            class="force-update"
            onclick={forceUpdate}
            disabled={forceUpdating}
            aria-label="Force update"
            title="Force update"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="force-icon {forceUpdating ? 'spinning' : ''}"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
          </button>
        </div>
        {#if buildLabel}
          <p class="about-build">Build {buildLabel}</p>
        {/if}
      </div>
    </section>
  </div>
</div>

<style>
  .settings { padding: 10px 0.75rem 0; height: 100dvh; display: flex; flex-direction: column; }
  .settings-head { padding: 1rem 0.25rem 0.25rem; }
  .title-row { display: inline-flex; gap: 0.5rem; align-items: center; }
  .cog-icon { width: 1.5rem; height: 1.5rem; }
  .settings-title { font-size: 1.5rem; font-weight: 700; }
  .settings-sub { font-size: 0.8125rem; color: rgba(0,0,0,0.55); margin-top: 0.125rem; }
  :global(.dark) .settings-sub { color: rgba(255,255,255,0.55); }
  .settings-scroll { flex: 1; overflow-y: auto; padding-bottom: 22dvh; display: flex; flex-direction: column; gap: 1rem; padding-top: 0.5rem; }
  .section { display: flex; flex-direction: column; gap: 0.4rem; }
  .section-label { font-size: 0.75rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(0,0,0,0.5); padding: 0 0.25rem; }
  :global(.dark) .section-label { color: rgba(255,255,255,0.5); }
  .card { background: rgba(0,0,0,0.04); border-radius: 0.75rem; overflow: hidden; }
  :global(.dark) .card { background: rgba(255,255,255,0.06); }
  .row-btn, .toggle-card { width: 100%; display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem; text-align: left; border: none; cursor: pointer; color: inherit; background: transparent; }
  .row-btn:active { background: rgba(0,0,0,0.06); }
  :global(.dark) .row-btn:active { background: rgba(255,255,255,0.08); }
  .row-main { display: flex; align-items: center; gap: 0.75rem; width: 100%; }
  .row-icon { width: 2.25rem; height: 2.25rem; border-radius: 0.625rem; display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: #fff; }
  .row-icon svg { width: 1.25rem; height: 1.25rem; }
  .jam-icon { background: linear-gradient(135deg, #d946ef, #f43f5e); }
  .jio-icon { background: #1ECCB0; }
  .spotify-icon { background: linear-gradient(135deg, #22c55e, #15803d); }
  .notif-icon { background: linear-gradient(135deg, #a855f7, #6d28d9); }
  .row-text { display: flex; flex-direction: column; gap: 0.1rem; min-width: 0; flex: 1; }
  .row-title { font-size: 0.95rem; font-weight: 600; }
  .row-desc { font-size: 0.75rem; color: rgba(0,0,0,0.55); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :global(.dark) .row-desc { color: rgba(255,255,255,0.55); }
  .chevron { font-size: 1.5rem; line-height: 1; color: rgba(0,0,0,0.3); margin-left: auto; padding-right: 0.25rem; }
  :global(.dark) .chevron { color: rgba(255,255,255,0.3); }
  .divider { height: 1px; background: rgba(0,0,0,0.08); margin-left: 3.75rem; }
  :global(.dark) .divider { background: rgba(255,255,255,0.08); }
  .switch { position: relative; width: 2.75rem; height: 1.6rem; flex-shrink: 0; }
  .switch input { opacity: 0; width: 0; height: 0; position: absolute; }
  .slider { position: absolute; inset: 0; background: rgba(0,0,0,0.2); border-radius: 999px; transition: background-color 200ms; cursor: pointer; }
  :global(.dark) .slider { background: rgba(255,255,255,0.2); }
  .slider::before { content: ""; position: absolute; width: 1.25rem; height: 1.25rem; left: 0.175rem; top: 0.175rem; background: #fff; border-radius: 50%; transition: transform 200ms; box-shadow: 0 1px 3px rgba(0,0,0,0.3); }
  .switch input:checked + .slider { background: #7c3aed; }
  .switch input:checked + .slider::before { transform: translateX(1.15rem); }
  .about-card { padding: 0.875rem; display: flex; flex-direction: column; gap: 0.35rem; }
  .about-top { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
  .about-version { font-size: 1rem; font-weight: 700; }
  .about-build { font-size: 0.6875rem; color: rgba(0,0,0,0.4); }
  :global(.dark) .about-build { color: rgba(255,255,255,0.4); }
  .force-update { display: grid; place-items: center; width: 2rem; height: 2rem; padding: 0; border: none; border-radius: 999px; background: transparent; color: #ef4444; cursor: pointer; }
  .force-update:active { background: rgba(239,68,68,0.12); }
  .force-update:disabled { opacity: 0.5; cursor: default; }
  .force-icon { width: 1.1rem; height: 1.1rem; }
  .force-icon.spinning { animation: spin 800ms linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
