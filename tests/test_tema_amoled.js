#!/usr/bin/env node
/* Tema AMOLED preto + vermelho (ordem extra 2027-01-01): tokens do dark,
   contraste WCAG calculado dos valores reais do index.html, alarme
   distinto do acento, claro/impressão preservados, reduced-motion. */
"use strict";
const fs = require("fs"), assert = require("assert"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
let n = 0;
function ok(cond, msg) { assert(cond, msg); n++; }

function bloco(ini) {
  const a = html.indexOf(ini); assert(a > -1, "bloco não encontrado: " + ini);
  const b = html.indexOf("}", a); return html.slice(a, b);
}
function tokens(txt) {
  const m = {}, re = /--([a-z0-9-]+):(#[0-9a-fA-F]{6})/g; let x;
  while ((x = re.exec(txt))) m[x[1]] = x[2].toLowerCase();
  return m;
}
const claro = tokens(bloco(":root{"));
const dark = tokens(bloco('[data-theme="dark"]{'));

function lum(h) {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contraste(a, b) {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/* fundo preto puro e superfícies um tom acima */
ok(dark.bg === "#000000", "fundo AMOLED preto puro");
ok(dark.side === "#000000", "lateral preta pura");
["surface", "surface2", "surface3"].forEach(k =>
  ok(lum(dark[k]) > 0 && lum(dark[k]) < 0.02, k + " um tom acima do preto: " + dark[k]));
ok(lum(dark.surface) < lum(dark.surface2) && lum(dark.surface2) < lum(dark.surface3),
   "escada de superfícies crescente");

/* texto claro legível sobre fundo e superfícies (AA texto normal >= 4.5) */
["ink", "ink2", "ink3", "side-ink", "side-dim"].forEach(k => {
  ok(contraste(dark[k], dark.bg) >= 4.5, k + " sobre fundo: " + contraste(dark[k], dark.bg).toFixed(2));
  ok(contraste(dark[k], dark.surface2) >= 4.5, k + " sobre surface2");
});
/* acento vermelho legível como texto e como fundo de ação */
ok(contraste(dark.red, dark.bg) >= 4.5, "acento vermelho como texto no preto");
ok(contraste(dark["on-action"], dark.action) >= 4.5, "texto sobre ação vermelha");
ok(contraste(dark["on-action"], dark["action-hover"]) >= 4.5, "texto sobre ação (hover)");
/* semáforos legíveis nos seus fundos suaves e no preto */
[["green", "green-soft"], ["amber", "amber-soft"], ["bad", "bad-soft"],
 ["blue", "blue-soft"], ["red", "red-soft"]].forEach(([f, b]) => {
  ok(contraste(dark[f], dark[b]) >= 4.5, f + " sobre " + b + ": " + contraste(dark[f], dark[b]).toFixed(2));
  ok(contraste(dark[f], dark.bg) >= 4.5, f + " sobre preto");
});
/* alarme distinguível do acento: matiz laranja, não vermelho */
ok(dark.bad !== dark.red && dark.bad !== dark.action, "alarme != acento");
const canal = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
ok(canal(dark.bad)[1] > 100 && canal(dark.red)[1] < 130 && canal(dark.action)[1] < 40,
   "alarme puxa para laranja; ação é vermelho fechado");
/* categorias de parada legíveis no preto */
Object.keys(dark).filter(k => k.indexOf("cat-") === 0).forEach(k =>
  ok(contraste(dark[k], dark.bg) >= 4.5, k + " legível no preto"));

/* claro preservado e impressão clara */
ok(claro.bg === "#eef0f3" && claro.surface === "#ffffff", "tema claro intacto");
ok(html.indexOf("@media print{:root{color-scheme:light}") > -1, "impressão força claro");
ok(html.indexOf(".rel-paper{background:#fff") > -1, "papel de relatório branco");
/* acento guiando o olho + movimento respeitando reduced-motion */
ok(html.indexOf('[data-theme="dark"] .nav-item.on::before{background:var(--red)') > -1,
   "indicador de navegação vermelho");
ok(html.indexOf('[data-theme="dark"] .next-step{border-left-color:var(--red)}') > -1,
   "próximo passo com acento");
ok(html.indexOf("prefers-reduced-motion:reduce") > -1, "reduced-motion desliga animação");
ok(html.indexOf('content="#000000"') > -1, "theme-color preto no dark");
ok(html.indexOf("amoled-vermelho") > -1, "versão visível do tema");

console.log("OK - " + n + " verificações de tema AMOLED + vermelho");
