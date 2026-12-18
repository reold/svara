import { writable, get } from "svelte/store";

export interface ToastItem {
  id: number;
  content: string;
  emphasis?: string;
  icon?: "check" | "play" | "shuffle";
}

const _w = typeof window !== "undefined" ? (window as any) : null;

// Share one store across module instances (dev/HMR chunks).
let store = _w && _w.__svaraToastStore;
if (!store) {
  store = writable<ToastItem[]>([]);
  if (_w) _w.__svaraToastStore = store;
}

import type { Writable } from "svelte/store";

export const toasts = store as Writable<ToastItem[]>;

let counter = _w && typeof _w.__svaraToastCounter === "number" ? _w.__svaraToastCounter : 0;
if (_w) _w.__svaraToastCounter = counter;

export function showToast(
  content: string,
  emphasis: string = "",
  timeout: number = 2500,
  icon?: "check" | "play" | "shuffle",
): number {
  const id = ++counter;
  if (_w) _w.__svaraToastCounter = counter;
  toasts.update((items) => [
    ...items,
    { id, content, emphasis: emphasis || undefined, icon },
  ]);

  window.setTimeout(() => {
    removeToast(id);
  }, timeout);

  return id;
}

export function removeToast(id: number): void {
  toasts.update((items) => items.filter((toast) => toast.id !== id));
}
