import { writable, get } from "svelte/store";

export interface ToastItem {
  id: number;
  content: string;
  emphasis?: string;
  icon?: "check" | "play" | "shuffle";
}

import type { Writable } from "svelte/store";

const MAX_TOASTS = 3;

export const toasts = writable<ToastItem[]>([]) as Writable<ToastItem[]>;

let counter = 0;

export function showToast(
  content: string,
  emphasis: string = "",
  timeout: number = 2500,
  icon?: "check" | "play" | "shuffle",
): number {
  const id = ++counter;
  toasts.update((items) => {
    const next = [
      ...items,
      { id, content, emphasis: emphasis || undefined, icon },
    ];
    return next.length > MAX_TOASTS
      ? next.slice(next.length - MAX_TOASTS)
      : next;
  });

  if (typeof window !== "undefined") {
    window.setTimeout(() => {
      removeToast(id);
    }, timeout);
  }

  return id;
}

export function removeToast(id: number): void {
  toasts.update((items) => items.filter((toast) => toast.id !== id));
}
