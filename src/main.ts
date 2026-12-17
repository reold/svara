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

// Emergency rolling-release mode: always check for and activate the newest build.
// Only register in production; dev has no sw.js and returns index.html (MIME error).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const base = import.meta.env.BASE_URL;
  let reloading = false;
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // First install after a force update: no need to reload again.
    if (!hadController) {
      hadController = true;
      return;
    }
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register(
        `${base}sw.js?v=${__SW_BUILD__}`,
        { scope: base, updateViaCache: "none" }
      );
      const check = () => reg.update().catch(() => {});
      check();
      setInterval(check, 30_000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
      window.addEventListener("focus", check);
      window.addEventListener("online", check);
    } catch {
      /* ignore */
    }
  };

  window.addEventListener("load", register);
}

export default app;
