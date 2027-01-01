#!/usr/bin/env node
/* Testes da rodada de interface 2027-01-01 (ondas 5–9): próximo passo,
   paleta, vazios, densidade e travas de regressão das ondas 1–4.
   Extrai as funções puras do index.html — nada de lógica replicada aqui.
   Fixtures sintéticas; nenhum dado de operação. */
"use strict";
const fs = require("fs"), assert = require("assert"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
let n = 0;
function ok(cond, msg) { assert(cond, msg); n++; }
function secao(ini, fim) {
  const a = html.indexOf(ini), b = html.indexOf(fim, a);
  assert(a > -1 && b > a, "seção não encontrada: " + ini);
  return html.slice(a, b);
}
function funcao(nome) {
  const a = html.indexOf("function " + nome + "(");
  assert(a > -1, "função não encontrada: " + nome);
  let i = html.indexOf("{", a), prof = 0;
  for (let j = i; j < html.length; j++) {
    if (html[j] === "{") prof++;
    else if (html[j] === "}" && --prof === 0) return html.slice(a, j + 1);
  }
  throw new Error("função sem fechamento: " + nome);
}

/* utilidades reais do app, extraídas */
(0, eval)(funcao("esc"));
(0, eval)(funcao("normTxt"));

/* --- onda 5: próximo passo --- */
(0, eval)(secao("/* ---------- interface onda 5: próximo passo (funções puras)",
                "/* ---------- interface onda 5: faixa"));
const VIEWS = JSON.parse(fs.readFileSync(
  path.join(__dirname, "features.json"), "utf8")).views;
const ADMIN_ONLY = ["colar", "import_master", "usuarios"];
VIEWS.forEach(function (v) {
  const adm = proximoPassoDados(v, {admin: true, panelId: 4, lancadoHoje: true,
    faltamHoje: 0, proximoPendente: null, baseVazia: false});
  const con = proximoPassoDados(v, {consulta: true, panelId: 4, lancadoHoje: true,
    faltamHoje: 0, proximoPendente: null, baseVazia: false});
  if (v !== "dashboard") {
    ok(adm && adm.texto && adm.rotulo, "admin tem próximo passo em " + v);
    ok(con && con.texto && con.rotulo, "consulta tem próximo passo em " + v);
  }
  ok(!con || ADMIN_ONLY.indexOf(con.destino) < 0,
     "consulta nunca é mandada para destino admin em " + v);
  ok(!con || !con.acao, "consulta nunca ganha ação de escrita em " + v);
});
ok(proximoPassoDados("dashboard", {admin: true, faltamHoje: 0}) === null,
   "dashboard completo não repete o Agora");
let d = proximoPassoDados("dashboard", {admin: true, faltamHoje: 3,
  proximoPendente: {id: 4, nome: "Embalagem", curto: "Embalagem"}});
ok(d && d.acao === "ir-painel" && d.painelId === 4 && /Faltam 3/.test(d.texto),
   "dashboard aponta o próximo painel pendente");
d = proximoPassoDados("painel", {admin: true, panelId: 5, lancadoHoje: false});
ok(d && d.acao === "lancar-painel" && d.painelId === 5, "painel sem lançamento de hoje");
d = proximoPassoDados("painel", {admin: true, panelId: 5, lancadoHoje: true,
  proximoPendente: {id: 6, nome: "Revisão", curto: "Revisão"}});
ok(d && d.acao === "ir-painel" && d.painelId === 6, "painel lançado aponta o próximo");
d = proximoPassoDados("painel", {admin: true, panelId: 5, lancadoHoje: true});
ok(d && d.destino === "check", "tudo lançado aponta o Check");
d = proximoPassoDados("sop", {admin: true, baseVazia: true});
ok(d && d.destino === "import_master", "base vazia manda admin importar");
d = proximoPassoDados("sop", {consulta: true, baseVazia: true});
ok(d && d.destino === "manual", "base vazia manda consulta ao manual");
ok(proximoPassoDados("check", {loading: true}) === null, "carregando não mostra faixa");
ok(proximoPassoDados("check", {erro: true}) === null, "erro não mostra faixa");

/* --- onda 6: paleta --- */
(0, eval)(secao("/* ---------- paleta de comandos (funções puras)",
                "/* ---------- paleta de comandos ---------- */"));
const ACOES = [
  {label: "Ocorrências", hint: "gestão", kw: "acao dono prazo"},
  {label: "Check de Metas", hint: "gestão", kw: "paradas gap"},
  {label: "Aderência Diária", hint: "planejamento", kw: "diarizado"},
  {label: "Estoques Brasil", hint: "planejamento", kw: "ruptura"},
  {label: "Sala de Controle", hint: "operação", kw: "inicio dashboard"},
  {label: "Controle de Qualidade", hint: "gestão", kw: "fila"}
];
ok(palFiltrar(ACOES, "ocorrencias")[0].label === "Ocorrências",
   "busca sem acento acha Ocorrências");
ok(palFiltrar(ACOES, "aderencia diaria").length === 1,
   "multi-termo sem acento");
ok(palFiltrar(ACOES, "planejamento").length === 2,
   "grupo (hint) é pesquisável");
ok(palFiltrar(ACOES, "ruptura")[0].label === "Estoques Brasil",
   "sinônimo (kw) é pesquisável");
ok(palFiltrar(ACOES, "controle")[0].label === "Controle de Qualidade",
   "começo do nome ranqueia antes de trecho");
ok(palFiltrar(ACOES, "").length === ACOES.length, "busca vazia lista tudo");
ok(palFiltrar(ACOES, "xyzzy").length === 0, "sem match, lista vazia");
ok(palRealce("Ocorrências", "ocorrencias") === "<mark>Ocorrências</mark>",
   "realce cobre o nome acentuado");
ok(palRealce("Check de Metas", "metas") === "Check de <mark>Metas</mark>",
   "realce no trecho certo");
ok(palRealce("A<b>", "a") === "<mark>A</mark>&lt;b&gt;",
   "realce escapa HTML do rótulo");
ok(html.indexOf("Central do Dia PCP (cenário") < 0 &&
   html.indexOf('label:"Dashboard executivo"') < 0,
   "paleta sem nome velho nem duplicata da Sala");
ok(html.indexOf('label:"Colar fechamento"') > -1,
   "paleta inclui Colar fechamento (admin)");
ok(html.indexOf("pcp_pal_recentes") > -1, "paleta guarda recentes");
ok(html.indexOf('role="listbox"') > -1 &&
   html.indexOf("aria-activedescendant") > -1, "paleta com ARIA de lista");

/* --- onda 6: estado vazio que ensina --- */
global.podeEscrever = function () { return true; };
global.ic = function () { return ""; };
(0, eval)(funcao("estadoVazio"));
let vazio = estadoVazio({icon: "flag", titulo: "Nada ainda", texto: "Explica.",
  acoesAdmin: '<button data-x="admin">Criar</button>',
  acoesConsulta: '<button data-x="consulta">Ver manual</button>'});
ok(vazio.indexOf('data-x="admin"') > -1 && vazio.indexOf("Nada ainda") > -1,
   "vazio do admin tem ação de escrita");
global.podeEscrever = function () { return false; };
vazio = estadoVazio({icon: "flag", titulo: "Nada ainda", texto: "Explica.",
  acoesAdmin: '<button data-x="admin">Criar</button>',
  acoesConsulta: '<button data-x="consulta">Ver manual</button>'});
ok(vazio.indexOf('data-x="admin"') < 0 && vazio.indexOf('data-x="consulta"') > -1,
   "vazio da consulta não renderiza ação de escrita");
ok(html.indexOf(".empty.compact") > -1, "vazio compacto existe");

/* --- onda 7: densidade e tokens --- */
(0, eval)(funcao("proximaDensidade"));
(0, eval)(funcao("rotuloDensidade"));
ok(proximaDensidade("compact") === "comfortable", "densidade alterna p/ confortável");
ok(proximaDensidade("comfortable") === "compact", "densidade alterna p/ compacta");
ok(proximaDensidade(undefined) === "compact", "sem preferência, compacta é a troca");
ok(/compacta/.test(rotuloDensidade("compact")), "rótulo da densidade compacta");
ok(html.indexOf("--r-m:12px") > -1 && html.indexOf("var(--r-m)") > -1,
   "token de raio médio criado e usado");
ok(html.indexOf(".chip.on{background:var(--action)") > -1,
   "chip selecionado no token de ação (visível no dark)");
ok(html.indexOf(".tabs button.on{background:var(--action)") > -1,
   "aba selecionada no token de ação");
ok(html.indexOf('data-density="compact"') > -1 &&
   html.indexOf("pcp_densidade") > -1, "densidade persiste no aparelho");

/* --- onda 8: performance sem mudar comportamento --- */
ok(html.indexOf('rel="preconnect"') > -1, "preconnect ao banco");
ok(html.indexOf("contain-intrinsic-size:auto 150px") > -1,
   "content-visibility com altura por componente");
ok(html.indexOf("ligarDelegacaoShell") > -1 &&
   html.indexOf("_delegacaoShellLigada") > -1,
   "delegação do shell registrada uma vez");
ok(html.indexOf("{once:true}") < 0, "sem listener once acumulado por render");
ok(html.indexOf("_rpCache") > -1, "rowsPeriodo memoizado por render");
ok(html.indexOf('aria-busy="true"') > -1, "carregamento anunciado (aria-busy)");

/* --- ondas 1–4 intactas --- */
["Seus mais usados", "Auditoria do Dia", "Estrutura do último",
 "formulário preservado", "content-visibility:auto",
 "prefers-reduced-motion"].forEach(function (m) {
  ok(html.indexOf(m) > -1, "marcador das ondas 1–4 preservado: " + m);
});
ok(!/<script[^>]+src=/.test(html), "sem script externo (Citrix)");

console.log("OK - " + n + " verificações de interface (ondas 5–9)");
