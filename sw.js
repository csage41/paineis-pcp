/* Painéis PCP — service worker do PWA.
   Cache só da casca (index/manifest/ícones, mesma origem). Dados do
   Supabase (outra origem) NUNCA entram em cache: lançamento offline vai
   para a fila do app e sincroniza ao reconectar. Se o registro falhar
   (ex.: Citrix), a ferramenta segue normal sem SW. */
var CACHE = "paineis-pcp-v20270101-central1";
var SHELL = ["./", "./index.html", "./manifest.webmanifest",
             "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (ev) {
  ev.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
      .catch(function () { /* casca parcial: segue sem travar a instalação */ })
  );
});

self.addEventListener("activate", function (ev) {
  ev.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (ev) {
  var url;
  try { url = new URL(ev.request.url); } catch (e) { return; }
  if (ev.request.method !== "GET") return;
  if (url.origin !== self.location.origin) return; /* Supabase: rede pura */
  if (ev.request.mode === "navigate") {
    /* rede primeiro (versão nova vence); offline cai para a casca em cache */
    ev.respondWith(
      fetch(ev.request).then(function (resp) {
        if (resp.ok) { var copia = resp.clone();
          caches.open(CACHE).then(function (c) { c.put("./index.html", copia); }); }
        return resp;
      }).catch(function () {
        return caches.match("./index.html");
      })
    );
    return;
  }
  ev.respondWith(
    caches.match(ev.request).then(function (hit) {
      return hit || fetch(ev.request).then(function (resp) {
        if (resp.ok) { var copia = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(ev.request, copia); }); }
        return resp;
      });
    })
  );
});
