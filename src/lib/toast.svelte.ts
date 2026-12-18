import { writable } from "svelte/store";
import type { Writable } from "svelte/store";

export interface ToastItem {
  id: number;
  content: string;
  emphasis?: string;
  icon?: "check" | "play" | "shuffle";
}

const MAX_TOASTS = 3;

export const toasts = writable<ToastItem[]>([]) as Writable<ToastItem[]>;

let counter = 0;
const timers = new Map<number, any>();

export function showToast(
  content: string,
  emphasis: string = "",
  timeout: number = 2500,
  icon?: "check" | "play" | "shuffle",
): number {
  // Dedupe identical toasts: remove existing before adding.
  toasts.update((items) => {
    const filtered = items.filter(
      (t) => !(t.content === content && t.emphasis === (emphasis || undefined) && t.icon === icon),
    );
    for (const t of items) {
      if (t.content === content && t.emphasis === (emphasis || undefined) && t.icon === icon) {
        const timer = timers.get(t.id);
        if (timer) {
          clearTimeout(timer);
          timers.delete(t.id);
        }
      }
    }
    return filtered;
  });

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
    const timer = window.setTimeout(() => {
      removeToast(id);
    }, timeout);
    timers.set(id, timer);
  }

  return id;
}

export function removeToast(id: number): void {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  toasts.update((items) => items.filter((toast) => toast.id !== id));
}