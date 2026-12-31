#!/usr/bin/env node
/* Testes do parser "Colar fechamento" com fixtures SINTÉTICAS
   (padrões anonimizados; nenhum dado real de produção). */
"use strict";
const fs = require("fs"), assert = require("assert"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const ini = html.indexOf("/* ---------- colar fechamento");
const fim = html.indexOf("/* ---------- tela ---------- */", ini);
assert(ini > -1 && fim > ini, "seção do parser não encontrada");

// stubs mínimos do app
let _uid = 0;
global.uid = () => "u" + (++_uid);
global.pad = n => String(n).padStart(2, "0");
global.todayStr = () => "2026-12-31";
global.fmtDate = d => d;
global.fmt = (v, d) => Number(v).toFixed(d || 0);
global.fmtPct = v => Number(v).toFixed(1) + "%";
global.normTxt = t => String(t || "").trim().toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
global.TURNOS = ["1º turno", "2º turno", "3º turno"];
global.PANELS = [3,4,5,6,7,8,9,11].map(id => ({id, nome: "P" + id,
  metaReal: [3,4,5,6,7,8,9].includes(id) ? 1 : 0}));
global.panelById = id => global.PANELS.find(p => p.id === id) || global.PANELS[0];
global.avisoFonte = () => "aviso fonte";
global.S = {entries: []};
global.chaveUnicidade = e => [e.painel, e.data, e.turno || "", e.classe || ""].join("|");

(0, eval)(html.slice(ini, fim));

let n = 0;
function ok(cond, msg) { assert(cond, msg); n++; }
function acha(ps, painel, classe) {
  return ps.find(p => p.painel === painel && (!classe || p.classe === classe));
}

// 1. Embalagem de linguiça
let r = cfInterpretar(`[20/12, 7:22 PM] Supervisor A: Produção 18/12
Embalagem de linguiça
Meta 70.000
Real
Grossa LCG 50.000
Retas 10.000
Total 60.000
Calabresa
Pouch 0,40
Pallet 0,30
Revisão
1° turno 30
2° turno 25
Reprocesso
Limpo 700
Gerado 200
Varredura
120`);
let p = acha(r.propostas, 4, "Cozidas");
ok(p && p.meta === 70000 && p.realizado === 60000 && p.data === "2026-12-18", "emb linguiça meta/real/data");
ok(p.extra.campos.lcg_kg === 50000 && p.extra.campos.sobrepeso_pouch_pct === 0.4, "emb linguiça campos");
ok(acha(r.propostas, 6) && acha(r.propostas, 6).realizado === 30, "revisão turno");

// soma divergente gera alerta, sem corrigir
r = cfInterpretar("Embalagem de linguiça 19/12\nMeta 70.000\nLCG 50.000\nML 5.000\nTotal 60.000");
p = acha(r.propostas, 4, "Cozidas");
ok(p.realizado === 60000 && p.alertas.some(a => /Partes somam/.test(a)), "alerta de soma");

// 2. Pasteurização + túnel, vazios com traço
r = cfInterpretar(`*21/12/2026*
*Pasteurização*
Dia: 10.000 kg
Noite: -- -- --
*Anomalias*
08:30 as 10:00 - tanque transbordando
SS - 1234567
*Túnel de Congelamento*
Manhã: 1.000 cxs
Tarde: 1.500 cxs
Noite: -- --- ---`);
ok(acha(r.propostas, 5, "PAS").realizado === 10000, "pasteurização dia");
ok(!r.propostas.some(x => x.painel === 5 && x.turno === "3º turno"), "noite vazia não lança");
ok(r.propostas.filter(x => x.painel === 7).length === 2, "túnel manhã/tarde");
ok(acha(r.propostas, 5, "PAS").alertas.some(a => /Sem meta/.test(a)), "alerta sem meta");

// 3. Cozimento com soma de varredura
r = cfInterpretar(`*Cozimento 21/12- 2°turno*
*Produto cozidos para embalar*
20.000 Kg
*Produtos em processo de cozimento*
40.000 Kg
*Produtos em ciclo*- 0 Kg
*Total* - 60.000 kg
Equipamento X com queimador desarmando de 12:00 as 13:00. Ss: 1234567. Impacto de 300kg
*Reprocesso sujo*- 3.000 kg
*Reprocesso limpo* - 4.000 kg
*quebra* - 14,5%
*Varredura*- 100+ 200 kg`);
p = acha(r.propostas, 11, "Cozidas");
ok(p && p.kg === 60000 && p.turno === "2º turno", "cozimento total/turno");
ok(p.extra.campos.varredura_kg === 300 && p.extra.campos.quebra_pct === 14.5, "cozimento campos");
ok(p.paradas.length >= 1 && p.paradas[0].perda_kg === 300, "cozimento parada");

// 4. Granel/PAS completo (4 blocos), % com ponto
r = cfInterpretar(`Segue a produção do dia 21/12/2026
*Granel 1° turno*
Meta: 70.000kg
Total embutido: 44.000kg
Batidas: 17
Reprocesso: 1.900kg
Quebra: 4.9%
*Anomalia*
95 minutos - impacto: 12.000kg
Motivo: Montagem de equipamentos
*PAS 1° turno*
Meta: 27.500
Total embutido: 22.000kg
Batidas: 10
*Embalagem Granel*
Produto: Exemplo 5kg
Meta: 67.500 kg
Volume: 34.000 kg
Sobre peso: 0.02%
*PAS*
Produto: Exemplo 500g
Meta: 24.000 kg
Volume: 21.000 kg
Sobre Peso: 1.7%`);
ok(r.propostas.length === 4, "granel/pas 4 propostas: " + r.propostas.length);
ok(acha(r.propostas, 3, "Granel").realizado === 44000, "embut granel");
ok(acha(r.propostas, 3, "PAS").meta === 27500, "embut pas");
ok(acha(r.propostas, 4, "Granel").realizado === 34000, "emb granel");
ok(acha(r.propostas, 4, "PAS").extra.campos.sobrepeso_pct === 1.7, "emb pas sobrepeso");
ok(acha(r.propostas, 3, "Granel").paradas[0].perda_kg === 12000, "parada com impacto preservado");

// 5. Embutimento de linguiças / área crua
r = cfInterpretar(`Embutimento de Linguiças, 21/12;
Diarizado 90.000
Realizado 86.000
Lcg 50.000
Lrg 16.000
PF 20.000
Varredura
PML 400
Cartilagem
Aves 4.000
Suína 600
Gordura Reestruturada
Meta 2.400
Realizado 6.000
Massadas 57
Reprocesso 7.000`);
p = acha(r.propostas, 3, "Cozidas");
ok(p && p.meta === 90000 && p.realizado === 86000, "embut linguiças");
ok(acha(r.propostas, 8).realizado === 6000, "cutter gordura");
ok(acha(r.propostas, 9, "Aves").realizado === 4000, "moedor aves");

// 6. Granel solto + embalagem de salsicha (duas mensagens)
r = cfInterpretar(`[22/12, 9:36 AM] Supervisor B: 22/12
Granel
Meta 70.000kg
Realizado 60.000 kg
Massa (25) 63.000 kg
Reprocesso 1.000 kg
Quebra 4.9 %
Varredura 40 kg
[22/12, 9:37 AM] Supervisor B: Fechamento da produção:
Embalagem de salsicha 1ºT - 22/12
Granel
Realizado: 55.000 kg
Sobrepeso: 5,0 kg | 0,06%
Reprocesso: 1.400 kg
Varredura: 25 kg`);
ok(r.mensagens === 2 && r.propostas.length === 2, "duas mensagens separadas");
ok(acha(r.propostas, 3, "Granel").realizado === 60000, "granel solto");
ok(acha(r.propostas, 4, "Granel").realizado === 55000, "emb salsicha");

// duplicidade contra lançamento existente desmarca
global.S.entries = [{painel: 4, data: "2026-12-22", turno: "1º turno", classe: "Granel"}];
r = cfInterpretar("Embalagem de salsicha 1ºT - 22/12\nRealizado: 55.000 kg");
p = acha(r.propostas, 4, "Granel");
ok(p && p.sel === false && p.alertas.some(a => /duplicidade/.test(a)), "duplicado desmarcado");
global.S.entries = [];

// texto não reconhecido
r = cfInterpretar("Bom dia pessoal, reunião às 10h");
ok(r.propostas.length === 0 && r.naoReconhecidas === 1, "não reconhecido");

// números
ok(cfNum("72.500") === 72500 && cfNum("0,39") === 0.39 && cfNum("4.9%") === 4.9
  && cfNum("85.735,6") === 85735.6 && cfNum("--") === null, "cfNum pt-BR");

console.log("OK - " + n + " verificações do parser Colar fechamento");
