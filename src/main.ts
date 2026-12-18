import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";

// Apply dark mode class based on system preference.
const applyDark = () => {
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
};
applyDark();
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyDark);

// Remove the cache-busting query from a force update, without a reload.
const cleanUrl = new URL(window.location.href);
if (cleanUrl.searchParams.has("v")) {
  cleanUrl.searchParams.delete("v");
  history.replaceState(
    null,
    "",
    cleanUrl.pathname + cleanUrl.search + cleanUrl.hash
  );
}

const app = mount(App, {
  target: document.getElementById("app")!,
});

// Register the service worker in production only.
// Check for updates silently; never reload without the user's consent.
// Only register in production; dev has no sw.js and returns index.html (MIME error).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const base = import.meta.env.BASE_URL;

  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register(
        `${base}sw.js?v=${__SW_BUILD__}`,
        { scope: base, updateViaCache: "none" }
      );

      const notifyUpdate = async () => {
        try {
          const { showToast } = await import("./lib/toast.svelte");
          showToast("Update available. Open Settings to update.", "", 8000);
        } catch {
          /* ignore */
        }
      };

      // Surface an already-waiting update (e.g. after a previous check).
      if (reg.waiting && navigator.serviceWorker.controller) {
        notifyUpdate();
      }

      reg.addEventListener("updatefound", () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (
            installing.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            notifyUpdate();
          }
        });
      });

      const check = () => reg.update().catch(() => {});
      check();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
    } catch {
      /* ignore */
    }
  };

  window.addEventListener("load", register);
}

export default app;
