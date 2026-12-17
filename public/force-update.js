// Emergency rolling-release mode: drop every old cache when a new SW activates.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = "svara-v11";
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => !key.includes(keep)).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

// Push notifications from the RServe worker.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
    if (typeof data !== "object" || data === null) data = { body: String(data) };
  } catch {
    try {
      data = { body: event.data ? event.data.text() : "" };
    } catch {
      data = {};
    }
  }
  const scope = new URL(self.registration.scope);
  const absolute = (value) => {
    try {
      return value ? new URL(value, scope).href : undefined;
    } catch {
      return undefined;
    }
  };
  const title = typeof data.title === "string" && data.title ? data.title : "Svara";
  const options = {
    body: typeof data.body === "string" ? data.body : "",
    icon: absolute(data.icon) || new URL("ios/192.png", scope).href,
    badge: absolute(data.badge) || new URL("ios/192.png", scope).href,
    image: absolute(data.image),
    tag: typeof data.tag === "string" ? data.tag : undefined,
    renotify: false,
    requireInteraction: true,
    silent: false,
    timestamp: typeof data.sent_at === "number" ? data.sent_at : Date.now(),
    actions: [
      { action: "open", title: "Open" },
      { action: "dismiss", title: "Dismiss" },
    ],
    data: {
      url: typeof data.url === "string" ? data.url : "/",
      task_id: data.task_id || null,
      file_id: data.file_id || null,
    },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;
  const data = event.notification.data || {};
  let target;
  try {
    target = new URL(data.url || "/", self.registration.scope).href;
  } catch {
    target = self.registration.scope;
  }
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const client = windows.find((c) => c.url.startsWith(self.registration.scope));
      if (client) {
        await client.focus();
      } else {
        await self.clients.openWindow(target);
      }
    })()
  );
});
