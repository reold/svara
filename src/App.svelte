<script lang="ts" module>
  // basic history API for closing modals etc.
  const modals = $state({ registered: [] } as {
    registered: {
      name: string;
      onClose: () => void;
      index: number;
      open: boolean;
    }[];
  });

  window.addEventListener("popstate", (e) => {
    const targetModal = [...modals.registered]
      .sort((m1, m2) => m1.index - m2.index)
      .at(-1);

    if (!targetModal) return;

    targetModal.open ? targetModal.onClose() : "";
  });

  export const hasOpenModal = () => modals.registered.some((modal) => modal.open);

  export const isTopModal = (name: string) => {
    const openModals = modals.registered.filter((modal) => modal.open);
    if (openModals.length === 0) return false;
    const top = openModals.sort((a, b) => a.index - b.index).at(-1);
    return top?.name === name;
  };

  export const getModalIndex = (name: string) =>
    modals.registered.find((modal) => modal.name === name)?.index ?? 0;

  export const registerModal = (name: string, onClose: () => void) => {
    const updateModal = (open: boolean) => {
      modals.registered = modals.registered.map((modal) => {
        if (modal.name == name && modal.open != open) {
          modal.open = open;
          if (open) {
            const newIndex =
              ([...modals.registered]
                .sort((m1, m2) => m1.index - m2.index)
                .at(-1)?.index ?? -1) + 1;

            modal.index = newIndex;

            history.pushState(
              modals.registered.map((modal) => {
                return {
                  name: modal.name,
                  open: modal.open,
                  index: modal.index,
                };
              }),
              "",
            );
          } else {
            modal.index = 0;
          }
        }
        return modal;
      });
    };

    modals.registered = [
      ...modals.registered.filter((modal) => modal.name !== name),
      {
        name,
        onClose: () => {
          updateModal(false);
          onClose();
        },
        index: 0,
        open: false,
      },
    ];

    return updateModal;
  };

</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { get } from "svelte/store";
  import { config, useStorage } from "./storage.svelte";
  import { useNotifications } from "./notifications.svelte";

  import SvaraLogo from "./lib/SvaraLogo.svelte";
  import Toasts from "./components/Toasts.svelte";
  import { fade } from "svelte/transition";
  import { ViewInfo } from "./store.svelte";


  onMount(() => {
    useStorage.init().then(() => {
      if (get(config).preferences?.notifications) {
        useNotifications.enable({ prompt: false });
      }
    });
    setHashRouting();

    window.addEventListener("hashchange", setHashRouting);
  });

  const routing: { [key: string]: { component: any } } = {
    home: { component: () => import("./pages/Home.svelte") },
    dash: {
      component: () => import("./pages/dash/Dash.svelte"),
    },
    geet: {
      component: () => import("./pages/Geet.svelte"),
    },
    auth: {
      component: () => import("./pages/Auth.svelte"),
    },
    experiment: {
      component: () => import("./pages/Experiment.svelte"),
    },
  };

  let route = $state(routing.home);
  let props = $state({});

  const setHashRouting = () => {
    const routeParams = window.location.hash.slice(1);

    if (routeParams === "dash" || routeParams.startsWith("dash/")) {
      route = routing.dash;
      return;
    }

    if (!routing[routeParams]) {
      // special "join" case
      if (routeParams.startsWith("join")) {
        props = {
          jamInfo: { create: false, roomId: routeParams.substring(4) },
        };
        $ViewInfo.sheets.jam = true;
        route = routing.dash;
      } else {
        route = routing.home;
      }
      return;
    }
    route = routing[routeParams];
  };
</script>

<Toasts />

{#await route.component()}
  <div
    class="app-loading"
    in:fade={{ duration: 100, delay: 100 }}
    out:fade={{ duration: 100, delay: 0 }}
  >
    <!-- 500 ms -->
    <SvaraLogo class="app-logo" />
    <h1 class="app-loading-title">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        class="app-spinner"
        style="animation-duration: 750ms;"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
        />
      </svg>Loading...
    </h1>
    <p class="app-loading-sub">
      Svara loads pages on-demand, so you only get what you need
    </p>
  </div>
{:then PageComponent}
  <PageComponent.default {...props} />
{:catch}
  <p>Failed to load page.</p>
{/await}

<style>
  .app-loading { z-index: 0; height: 100dvh; width: 100%; position: absolute; top: 0; left: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0 2.5dvw; color: #000; background: rgba(255,255,255,0.5); backdrop-filter: blur(4px) brightness(0.5); }
  :global(.dark) .app-loading { color: #fff; background: rgba(0,0,0,0.58); }
  .app-logo { height: 30dvh; width: 30dvh; animation: pulse 2s infinite; }
  .app-loading-title { font-size: 1.5rem; font-weight: 500; text-align: center; margin-top: 2rem; }
  .app-spinner { width: 1em; height: 1em; margin-right: 0.5rem; animation: spin 0.75s linear infinite; display: inline; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }
  .app-loading-sub { color: rgba(0,0,0,0.8); text-align: center; font-size: 0.875rem; max-width: 75%; }
  :global(.dark) .app-loading-sub { color: rgba(255,255,255,0.5); }

</style>
