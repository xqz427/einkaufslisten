/* Merkt sich die App auf dem Gerät, damit sie im Laden auch ohne Internet startet.
   VERSION muss zu app.js passen; eine neue Version lädt alle Dateien frisch. */
const VERSION = "0.5.0";
const VORRAT = "einkaufslisten-" + VERSION;
const DATEIEN = ["./", "index.html", "style.css", "laeden.js", "app.js", "manifest.webmanifest", "schleife.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

self.addEventListener("install", e => e.waitUntil(
  caches.open(VORRAT).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("einkaufslisten-") && k !== VORRAT).map(k => caches.delete(k)))).then(() => self.clients.claim())));

/* Geteiltes kommt als Formular an. Es wird auf dem Gerät abgelegt (nie hochgeladen), dann öffnet sich die App. */
function ablegen(eingang) {
  return new Promise((ok, fehler) => {
    const r = indexedDB.open("einkaufslisten", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("bilder");
    r.onerror = () => fehler(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction("bilder", "readwrite");
      t.objectStore("bilder").put(eingang, "eingang");
      t.oncomplete = () => { r.result.close(); ok(); };
      t.onerror = () => fehler(t.error);
    };
  });
}
async function teilen(anfrage) {
  try {
    const f = await anfrage.formData();
    const bild = f.getAll("bilder").find(b => typeof b === "object" && b.size) || null;
    await ablegen({ title: String(f.get("title") || ""), text: String(f.get("text") || ""), url: String(f.get("url") || ""), bild });
  } catch (e) { /* App trotzdem öffnen, sie meldet, dass nichts angekommen ist */ }
  return Response.redirect(new URL("./?geteilt=1", self.registration.scope).href, 303);
}

self.addEventListener("fetch", e => {
  if (e.request.method === "POST" && new URL(e.request.url).pathname === new URL("teilen", self.registration.scope).pathname) return e.respondWith(teilen(e.request));
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VORRAT).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
