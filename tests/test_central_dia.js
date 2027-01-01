#!/usr/bin/env node
/* Testes das funções puras da Central do Dia (2027-01-01) com fixtures
   SINTÉTICAS e contas feitas à mão. Extrai a seção pura do index.html —
   nada de lógica replicada aqui. */
"use strict";
const fs = require("fs"), assert = require("assert"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const ini = html.indexOf("/* ---------- central do dia: funções puras");
const fim = html.indexOf("/* ---------- central do dia: tela ---------- */", ini);
assert(ini > -1 && fim > ini, "seção pura da Central do Dia não encontrada");
(0, eval)(html.slice(ini, fim));

let n = 0;
function ok(cond, msg) { assert(cond, msg); n++; }
function perto(a, b, msg) {
  assert(a != null && Math.abs(a - b) < 1e-9, msg + " (" + a + " != " + b + ")");
  n++;
}

/* --- hash de conferência FNV-1a 32 (valores conhecidos do algoritmo) --- */
ok(cdHashConferencia("") === "fnv1a32:811c9dc5", "hash vazio = offset basis");
ok(cdHashConferencia("a") === "fnv1a32:e40c292c", "hash de 'a' conhecido");
ok(cdHashBytes(new Uint8Array([97])) === "fnv1a32:e40c292c",
  "hash de bytes [97] = hash de 'a'");
ok(cdHashConferencia("ç") !== cdHashConferencia("c")
  && /^fnv1a32:[0-9a-f]{8}$/.test(cdHashConferencia("ç")),
  "hash UTF-8 distingue acento e tem formato fixo");
ok(cdCanonico({b: 1, a: [2, {d: 4, c: 3}]})
  === '{"a":[2,{"c":3,"d":4}],"b":1}', "JSON canônico ordena chaves");
ok(cdHashConferencia(cdCanonico({a: 1, b: 2}))
  === cdHashConferencia(cdCanonico({b: 2, a: 1})),
  "hash independe da ordem das chaves");

/* --- 1. simulador "e se?" ---
   real 10.000, meta até hoje 12.000, meta projetada 31.000,
   ritmo base 1.000 kg/dia, 10 dias restantes.
   ganho/dia = 100 (extra) + 10% de 1.000 (ritmo) + 60min/60 × 600 kg/h
             = 100 + 100 + 600 = 800. Projeção = 10.000 + 1.800×10 = 28.000.
   Aderência projetada = 28.000/31.000 = 90,322…%. Base = 20.000 (64,516…%). */
let sim = cdSimulacao({real: 10000, metaAteHoje: 12000, metaProj: 31000,
  ritmoBaseKgDia: 1000, diasRestantes: 10, extraKgDia: 100, ritmoPct: 10,
  minutosEvitadosDia: 60, ritmoKgHora: 600});
perto(sim.ganhoDia, 800, "sim ganho/dia");
perto(sim.ganhoTotal, 8000, "sim ganho total");
perto(sim.projecao, 28000, "sim projeção com cenário");
perto(sim.projecaoBase, 20000, "sim projeção base");
perto(sim.aderProj, 28000 / 31000 * 100, "sim aderência projetada");
perto(sim.aderProjBase, 20000 / 31000 * 100, "sim aderência base");
perto(sim.aderAtual, 10000 / 12000 * 100, "sim aderência atual");
perto(sim.gapProj, 3000, "sim gap projetado");
ok(cdSimulacao({real: 0, ritmoBaseKgDia: null, diasRestantes: 5}).semBase,
  "sim sem ritmo = sem base, sem projeção inventada");

/* --- 2. heatmap classe × dia + símbolo --- */
ok(cdSimboloAderencia(95, 90).simbolo === "✓", "símbolo ok");
ok(cdSimboloAderencia(85, 90).simbolo === "!", "símbolo atenção");
ok(cdSimboloAderencia(79, 90).simbolo === "×", "símbolo crítico");
ok(cdSimboloAderencia(null, 90).simbolo === "·", "símbolo sem base");
const diasHeat = ["2026-12-30", "2026-12-31", "2027-01-01"];
const heat = cdHeatmapDados([
  {painel: 4, classe: "Cozidas", data: "2026-12-30", meta: 1000, realizado: 950},
  {painel: 4, classe: "Cozidas", data: "2026-12-31", meta: 1000, realizado: 850},
  {painel: 4, classe: "Granel", data: "2026-12-30", meta: 500, realizado: 300},
  {painel: 5, classe: "PAS", data: "2026-12-30", meta: 200, realizado: 200},
  /* PAS na Embalagem é fora da fonte oficial: não pode virar célula */
  {painel: 4, classe: "PAS", data: "2026-12-31", meta: 999, realizado: 999},
  {painel: 4, classe: "Cozidas", data: "2027-01-01", meta: 1000,
   realizado: 1000, excluido_em: "2027-01-01T00:00:00Z"}
], diasHeat, 90);
const coz = heat.find(l => l.classe === "Cozidas");
perto(coz.celulas[0].ader, 95, "heat Cozidas 30/12 = 95%");
ok(coz.celulas[0].simbolo === "✓" && coz.celulas[1].simbolo === "!",
  "heat símbolos ✓/!");
ok(coz.celulas[2].simbolo === "·" && coz.celulas[2].ader === null,
  "heat sem lançamento (excluído não conta) = ·, nunca 0%");
ok(heat.find(l => l.classe === "Granel").celulas[0].simbolo === "×",
  "heat Granel 60% = ×");
const pas = heat.find(l => l.classe === "PAS");
ok(pas.celulas[0].simbolo === "✓" && pas.celulas[1].simbolo === "·",
  "heat PAS só conta no Pasteurizador (fonte oficial)");

/* --- 3. churn da diarização ---
   anterior: A 02/01=100, B 02/01=200, A 03/01=50 → Σ=350
   atual:    A 02/01=150, A 03/01=50, C 04/01=80 → Σ=280, Δ líquido −70
   |Δ|: 50 (alterado) + 200 (removido) + 80 (novo) = 330
   churn = 330/350 = 94,2857…% */
const churn = cdChurnDiarizacao(
  [{data: "2027-01-02", codigo_item: "A", kg: 100},
   {data: "2027-01-02", codigo_item: "B", kg: 200},
   {data: "2027-01-03", codigo_item: "A", kg: 50}],
  [{data: "2027-01-02", codigo_item: "A", kg: 150},
   {data: "2027-01-03", codigo_item: "A", kg: 50},
   {data: "2027-01-04", codigo_item: "C", kg: 80}]);
perto(churn.somaAnterior, 350, "churn soma anterior");
perto(churn.somaAtual, 280, "churn soma atual");
perto(churn.deltaKg, -70, "churn delta líquido");
perto(churn.somaAbsDelta, 330, "churn soma |delta|");
perto(churn.churnPct, 330 / 350 * 100, "churn % = Σ|Δ|/Σ anterior");
ok(churn.novos === 1 && churn.removidos === 1 && churn.alterados === 1
  && churn.chavesAlteradas === 3, "churn contagens novo/removido/alterado");
ok(churn.skusAlterados === 3 && churn.diasAlterados === 2,
  "churn SKUs/dias alterados");
ok(cdChurnDiarizacao([], [{data: "2027-01-02", codigo_item: "A", kg: 10}])
  .churnPct === null, "churn sem anterior = sem base (null)");

/* --- 6. cobertura de declaração de perdas ---
   Produção Cozidas 31/12 + 01..07/01 (8 dias → valem os últimos 7:
   01..07/01), Granel 06–07/01, PAS 07/01.
   Cozidas descartes: declarado todo dia menos 03/01 (02/01 com 0 kg conta)
     → 6/7. Reprocesso gerado: só 07/01 → 1/7 (consumo em 06/01 não conta).
     Estorno: nenhum → 0/7.
   Granel: descartes 2/2, reprocesso 0/2, estorno 1/2.
   PAS: descartes 1/1, reprocesso 0/1, estorno não aplicável.
   Geral: denominador 21+6+2=29, declarados 7+3+1=11 → 37,931…% */
const ent = [];
["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04",
 "2027-01-05", "2027-01-06", "2027-01-07"].forEach(d =>
  ent.push({painel: 4, classe: "Cozidas", data: d, meta: 1000, realizado: 900}));
["2027-01-06", "2027-01-07"].forEach(d =>
  ent.push({painel: 4, classe: "Granel", data: d, meta: 500, realizado: 450}));
ent.push({painel: 5, classe: "PAS", data: "2027-01-07", meta: 200, realizado: 190});
["2027-01-01", "2027-01-02", "2027-01-04", "2027-01-05", "2027-01-06",
 "2027-01-07"].forEach(d =>
  ent.push({painel: 14, classe: "Cozidas", data: d, kg: d === "2027-01-02" ? 0 : 10}));
ent.push({painel: 13, classe: "Cozidas", data: "2027-01-07", tipo: "Geração", kg: 5});
ent.push({painel: 13, classe: "Cozidas", data: "2027-01-06", tipo: "Consumo", kg: 5});
["2027-01-06", "2027-01-07"].forEach(d =>
  ent.push({painel: 14, classe: "Granel", data: d, kg: 3}));
ent.push({painel: 16, classe: "Granel", data: "2027-01-07", kg: 2});
ent.push({painel: 14, classe: "PAS", data: "2027-01-07", kg: 1});
const cob = cdCoberturaPerdas(ent, "2027-01-07");
ok(cob.datas.length === 7 && cob.datas[0] === "2027-01-01",
  "cobertura usa os últimos 7 dias com produção");
const linha = (c, k) => cob.linhas.find(l => l.classe === c && l.chave === k);
perto(linha("Cozidas", "descartes").coberturaPct, 6 / 7 * 100,
  "cobertura descartes Cozidas 6/7 (0 kg declarado conta)");
ok(linha("Cozidas", "descartes").naoDeclarados.join() === "2027-01-03",
  "não declarado nomeia o dia, nunca vira zero");
perto(linha("Cozidas", "reprocesso_gerado").coberturaPct, 1 / 7 * 100,
  "cobertura reprocesso gerado 1/7 (consumo não conta)");
perto(linha("Cozidas", "estorno").coberturaPct, 0,
  "cobertura estorno Cozidas 0/7");
perto(linha("Granel", "estorno").coberturaPct, 50,
  "cobertura estorno Granel 1/2");
ok(linha("PAS", "estorno").aplicavel === false,
  "estorno PAS não aplicável (painel sem classe PAS)");
ok(cob.totalDiasClassePainel === 29 && cob.totalDeclarados === 11,
  "cobertura geral denominador/declarados");
perto(cob.coberturaGeralPct, 11 / 29 * 100, "cobertura geral %");

/* --- 7. vida útil consumida por lote ---
   produção 01/01, validade 11/01 (10 dias): em 06/01 gastou 5 → 50% ✓;
   em 10/01 gastou 9 → 90% crítica ×; em 12/01 vencido, 110%. */
let vida = cdVidaUtilLote({producao: "2027-01-01", validade: "2027-01-11",
  peso: 100}, "2027-01-06");
perto(vida.pct, 50, "vida útil 50%");
ok(vida.faixa === "ok" && vida.simbolo === "✓" && vida.diasRestantes === 5,
  "vida útil faixa ok");
vida = cdVidaUtilLote({producao: "2027-01-01", validade: "2027-01-11"},
  "2027-01-10");
perto(vida.pct, 90, "vida útil 90%");
ok(vida.faixa === "critica" && vida.simbolo === "×", "vida útil crítica");
vida = cdVidaUtilLote({producao: "2027-01-01", validade: "2027-01-11"},
  "2027-01-12");
perto(vida.pct, 110, "vida útil vencido 110%");
ok(vida.faixa === "vencido", "vida útil vencido");
vida = cdVidaUtilLote({producao: null, validade: "2027-01-11"}, "2027-01-06");
ok(vida.pct === null && vida.problemas.some(p => /produção/.test(p)),
  "sem produção: problema nomeado, sem % inventado");
vida = cdVidaUtilLote({producao: "2027-01-11", validade: "2027-01-01"},
  "2027-01-06");
ok(vida.faixa === "incoerente", "validade antes da produção = incoerente");

/* --- 9. auditoria visível --- */
const aud = cdAuditoriaLancamentos([
  {id: "e1", painel: 4, classe: "Cozidas", data: "2026-12-10",
   created_at: "2026-12-10T08:00:00Z", updated_at: "2026-12-10T09:00:00Z"},
  {id: "e2", painel: 4, classe: "Cozidas", data: "2026-12-10",
   created_at: "2026-12-15T08:00:00Z", updated_at: "2026-12-15T08:00:00Z"},
  {id: "e3", painel: 4, classe: "Granel", data: "2026-12-20",
   created_at: "2026-12-20T08:00:00Z", updated_at: "2026-12-23T09:00:00Z",
   autor_email: "Autor Sintético"},
  {id: "e4", painel: 5, classe: "PAS", data: "2026-12-05",
   created_at: "2026-12-05T08:00:00Z", updated_at: "2027-01-02T08:00:00Z"},
  {id: "e5", painel: 4, classe: "Cozidas", data: "2026-11-05",
   created_at: "2026-11-05T08:00:00Z", updated_at: "2026-12-03T08:00:00Z"},
  {id: "e6", painel: 4, classe: "Cozidas", data: "2026-12-10"},
  {id: "e7", painel: 4, classe: "Cozidas", data: "2026-12-10",
   created_at: "2026-12-20T08:00:00Z", updated_at: "2027-01-02T08:00:00Z",
   excluido_em: "2027-01-02T09:00:00Z"}
], [
  {mes: "2026-12", status: "fechado", created_at: "2027-01-01T10:00:00Z"},
  {mes: "2026-11", status: "fechado", created_at: "2026-12-01T10:00:00Z"},
  {mes: "2026-11", status: "reaberto", created_at: "2026-12-02T10:00:00Z"}
]);
ok(aud.itens.length === 4, "auditoria: 4 com flag (e2,e3,e4,e5)");
ok(aud.criadosTardios === 1 && aud.editadosTardios === 3
  && aud.posFechamento === 1, "auditoria contagens por flag");
ok(aud.semCampos === 1, "auditoria conta lançamento sem timestamps");
const e4 = aud.itens.find(i => i.id === "e4");
ok(e4.flags.includes("pos_fechamento") && e4.autor === null,
  "pós-fechamento detectado; autor ausente não é inventado");
ok(aud.itens.find(i => i.id === "e3").autor === "Autor Sintético",
  "autor exibido quando o campo existe");
ok(!aud.itens.find(i => i.id === "e5").flags.includes("pos_fechamento"),
  "mês reaberto não gera pós-fechamento");

/* --- 10. manifesto de exportação --- */
const man = cdManifestoTexto({arquivo: "exemplo.xlsx",
  escopo: "Excel — Todos os dados lançados",
  geradoEm: "2027-01-01T09:00:00.000Z", autor: "modo local",
  contagens: {"Lançamentos": 42, "Abas": 3},
  hash: cdHashConferencia("conteudo"),
  baseHash: "bytes do .xlsx gerado"});
ok(/Escopo: Excel/.test(man) && /Lançamentos: 42/.test(man)
  && /Hash de conferência: fnv1a32:[0-9a-f]{8}/.test(man)
  && /não é assinatura criptográfica/.test(man),
  "manifesto tem escopo, contagens, hash e natureza declarada");

console.log("OK - " + n + " verificações da Central do Dia");
