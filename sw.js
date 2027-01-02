/* Painéis PCP — service worker do PWA.
   Cache só da casca (index/manifest/ícones, mesma origem). Dados do
   Supabase (outra origem) NUNCA entram em cache: lançamento offline vai
   para a fila do app e sincroniza ao reconectar. Se o registro falhar
   (ex.: Citrix), a ferramenta segue normal sem SW. */
var CACHE = "paineis-pcp-v20270102-confiabilidade";
var SHELL = ["./", "./index.html", "./manifest.webmanifest",
             "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (ev) {
  ev.waitUntil(
    caches.open(CACHE).then(function (c) {
      /* install parcial de verdade: um asset que falha (404 num ícone)
         não derruba a casca inteira */
      return Promise.all(SHELL.map(function (u) {
        return c.add(u).catch(function () { /* segue com o resto */ });
      }));
    }).then(function () { return self.skipWaiting(); })
      .catch(function () { /* sem cache: segue sem travar a instalação */ })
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
        return caches.match("./index.html").then(function (hit) {
          return hit || new Response(
            "<!doctype html><meta charset=utf-8><title>Painéis PCP</title>" +
            "<p>Sem conexão e sem cópia offline ainda. Abra o app uma vez " +
            "com internet para ele guardar a casca neste aparelho.</p>",
            { headers: { "Content-Type": "text/html; charset=utf-8" } });
        });
      })
    );
    return;
  }
  /* estáticos: stale-while-revalidate — responde do cache na hora e
     atualiza em segundo plano, sem prender ninguém em versão velha */
  ev.respondWith(
    caches.match(ev.request).then(function (hit) {
      var rede = fetch(ev.request).then(function (resp) {
        if (resp.ok) { var copia = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(ev.request, copia); }); }
        return resp;
      }).catch(function () { return hit; });
      if (hit) { ev.waitUntil(rede.catch(function () {})); return hit; }
      return rede;
    })
  );
});
