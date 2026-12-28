/* Merkt sich die App auf dem Gerät, damit sie im Laden auch ohne Internet startet.
   VERSION muss zu app.js passen; eine neue Version lädt alle Dateien frisch. */
const VERSION = "0.1.0";
const VORRAT = "einkaufslisten-" + VERSION;
const DATEIEN = ["./", "index.html", "style.css", "laeden.js", "app.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

self.addEventListener("install", e => e.waitUntil(
  caches.open(VORRAT).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("einkaufslisten-") && k !== VORRAT).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VORRAT).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
