/* Svara service worker — adapted from Svara main's Workbox setup
   (vite-plugin-pwa generateSW, registerType "prompt", skipWaiting:false,
   clientsClaim:false, cleanupOutdatedCaches, NetworkFirst images).
   Shipped at the app root on GitHub Pages so its scope controls the page. */
"use strict";
var VERSION = "svara-v28.11";
var SHELL_CACHE = VERSION + "-shell";
var IMAGE_CACHE = VERSION + "-images";
var API_CACHE = VERSION + "-api";
var SHELL = ["./", "index.html", "manifest.webmanifest", "icons/svara.svg", "../svara/ios/180.png", "../svara/ios/192.png", "../svara/ios/512.png"];

self.addEventListener("install", function (event) {
  /* No skipWaiting: an update waits until the user accepts it in the
     page, so playback is never interrupted by a reload. */
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (url) {
        return cache.add(new URL(url, self.location.href).href).catch(function () {});
      }));
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys
        .filter(function (key) { return key.indexOf(VERSION) !== 0; })
        .map(function (key) { return caches.delete(key); }));
    })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function staleWhileRevalidate(event, cacheName) {
  return caches.open(cacheName).then(function (cache) {
    return cache.match(event.request).then(function (hit) {
      var network = fetch(event.request).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) cache.put(event.request, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    });
  });
}

/* Range requests against a cached full response: Cache API cannot store
   206s and cache.match does not slice, but Safari requires Range for
   audio seek — slice the cached blob and answer 206 ourselves. */
function rangeResponse(event) {
  return caches.match(event.request, {ignoreSearch: true}).then(function (hit) {
    if (!hit) return fetch(event.request);
    return hit.blob().then(function (blob) {
      var m = /bytes=(\d*)-(\d*)/.exec(event.request.headers.get("range") || "");
      if (!m) return new Response(blob, {status: 200,
        headers: {"Accept-Ranges": "bytes", "Content-Type": blob.type}});
      var start = m[1] ? +m[1] : Math.max(0, blob.size - (+m[2] || 0));
      var end = m[1] && m[2] ? Math.min(+m[2], blob.size - 1) : blob.size - 1;
      if (start > end) return new Response(null, {status: 416,
        headers: {"Content-Range": "bytes */" + blob.size}});
      return new Response(blob.slice(start, end + 1), {status: 206, headers: {
        "Content-Range": "bytes " + start + "-" + end + "/" + blob.size,
        "Accept-Ranges": "bytes", "Content-Type": blob.type || "audio/mp4",
        "Content-Length": String(end - start + 1)}});
    });
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return; /* API proxy POSTs pass through */
  var url = new URL(req.url);

  /* Audio: serve cached downloads with Range slicing; uncached streams
     pass through to network (never cache partial/streamed bodies). */
  if (req.headers.has("range")) { event.respondWith(rangeResponse(event)); return; }
  if (/\.(?:m4a|mp3|mp4|aac|ogg|opus)$/i.test(url.pathname)) return;

  /* Navigations: network-first, offline fallback to the cached shell. */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(SHELL_CACHE).then(function (cache) { cache.put("../", copy); });
        return res;
      }).catch(function () {
        return caches.match(new URL("../", self.location.href).href)
          .then(function (hit) { return hit || caches.match(new URL("../index.html", self.location.href).href); });
      })
    );
    return;
  }

  /* Artwork: stale-while-revalidate (Svara main: NetworkFirst images). */
  if (req.destination === "image" || /\.(?:png|jpe?g|webp|svg|ico)$/i.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, IMAGE_CACHE));
    return;
  }

  /* API GETs (JioSaavn proxy, LRCLIB): stale-while-revalidate. */
  if (url.origin !== self.location.origin) {
    event.respondWith(staleWhileRevalidate(event, API_CACHE));
    return;
  }

  /* Same-origin shell assets: stale-while-revalidate. */
  event.respondWith(staleWhileRevalidate(event, SHELL_CACHE));
});

/* Push: every push must show a visible notification (iOS revokes silent
   subscriptions). Devices subscribe from the page (enablePushNotifications
   in index.html) through the shared Reold notification service. */
self.addEventListener("push", function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {
    data = {body: event.data ? event.data.text() : ""};
  }
  event.waitUntil(self.registration.showNotification(
    data.title || "Svara", {
      body: data.body || "",
      icon: "icons/192.png",
      badge: "icons/192.png",
      tag: data.tag || "svara",
      data: {url: data.url || "../"}
    }));
});
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var target = new URL((event.notification.data || {}).url || "../",
    self.location.href).href;
  event.waitUntil(clients.matchAll({type: "window", includeUncontrolled: true})
    .then(function (list) {
      for (var i = 0; i < list.length; i++)
        if ("focus" in list[i]) return list[i].focus();
      return clients.openWindow(target);
    }));
});
