// Push notifications via the RServe worker (shared VAPID server).
export const RSERVE_API = "https://rserve.reold.workers.dev";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

function toBase64Url(buf: ArrayBuffer | null) {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function isSupported() {
  return (
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export const useNotifications = {
  isSupported,

  async enable(options: { prompt?: boolean } = {}): Promise<boolean> {
    if (!isSupported()) return false;
    try {
      let permission = Notification.permission;
      if (permission === "default" && options.prompt !== false) {
        permission = await Notification.requestPermission();
      }
      if (permission !== "granted") return false;

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();

      const VAPID_PUBLIC_KEY = "BBibm2EvNPbf9vILpnmo5mLTELIQDcrgHH6uEr5A3mhAd2_HY9k49UDbbO1vmOS4Mz0RD_zPsBoutjLvQGH3Q-Y";
      const hRes = await fetch(`${RSERVE_API}/api/health`);
      if (!hRes.ok) return false;
      const h = await hRes.json();
      if (!h?.push_enabled) return false;
      if (h?.vapid_public_key && h.vapid_public_key !== VAPID_PUBLIC_KEY) return false;

      if (sub && sub.options?.applicationServerKey) {
        if (
          toBase64Url(sub.options.applicationServerKey as ArrayBuffer | null) !==
          h.vapid_public_key
        ) {
          await sub.unsubscribe();
          sub = null;
        }
      }
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            VAPID_PUBLIC_KEY,
          ) as BufferSource,
        });
      }

      const res = await fetch(`${RSERVE_API}/api/push/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...sub.toJSON(), app: "svara" }),
      });
      if (!res.ok) return false;
      return true;
    } catch (e) {
      console.error("[notifications] enable failed", e);
      return false;
    }
  },

  async disable(): Promise<void> {
    if (!isSupported()) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return;
      const endpoint = sub.endpoint;
      const res = await fetch(`${RSERVE_API}/api/push/unsubscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      if (!res.ok) throw new Error("unsubscribe failed");
      await sub.unsubscribe();
    } catch (e) {
      console.error("[notifications] disable failed", e);
    }
  },
};
