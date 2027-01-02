#!/usr/bin/env node
/* Confiabilidade PCP 2027-01-02: funções puras extraídas do index.html,
   fixtures SINTÉTICAS e contas feitas à mão. Nada de lógica replicada. */
"use strict";
const fs = require("fs"), assert = require("assert"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const ini = html.indexOf("/* ---------- escritorio 2027-01-02: funções puras");
const fim = html.indexOf("/* ---------- escritorio 2027-01-02: tela ---------- */", ini);
assert(ini > -1 && fim > ini, "seção pura não encontrada");
(0, eval)(html.slice(ini, fim));
let n = 0;
function ok(cond, msg) { assert(cond, msg); n++; }
function perto(a, b, msg) { assert(a != null && Math.abs(a - b) < 1e-9, msg + " (" + a + " != " + b + ")"); n++; }

/* 2) fila legada: legado não sincroniza; adoção carimba dono */
const fila = [
  {client_uuid: "a", dono_id: "u1"},
  {client_uuid: "b"},
  {client_uuid: "c", dono_id: "u2"},
  {client_uuid: "d", dono_id: "u1", travado: true}];
const fc = esc2FilaClassificar(fila, "u1");
ok(fc.meus.length === 2 && fc.legados.length === 1 && fc.outros.length === 1,
  "classifica meus/legados/outros");
ok(esc2FilaSincronizaveis(fila, "u1").map(x => x.client_uuid).join() === "a",
  "sincronizável é só o meu não travado; legado e outra conta fora");
const adocao = esc2FilaAdotarLegados(fila, "u1", "2027-01-02T09:00:00Z");
ok(adocao.adotados === 1, "adota 1 legado");
ok(adocao.fila[1].dono_id === "u1" && adocao.fila[1].adocao === "revisao_de_sessao",
  "adoção carimba dono e origem");
ok(esc2FilaSincronizaveis(adocao.fila, "u1").length === 2,
  "após adoção, legado sincroniza nesta conta");
ok(esc2FilaSincronizaveis(adocao.fila, "u2").length === 1,
  "adotado não sincroniza na outra conta");

/* 3) coerência de sessão só leitura */
ok(esc2CoerenciaSessao({acesso: "admin", userId: "u1", donoId: "u1"}).coerente,
  "admin dono de si é coerente");
const div = esc2CoerenciaSessao({acesso: "consulta", userId: "u2", donoId: "u2",
  filaLegados: 2, filaOutros: 1});
ok(!div.coerente && div.divergencias.length === 3, "nomeia 3 divergências");
ok(esc2CoerenciaSessao({local: true, simPapel: "consulta"}).papel.indexOf("consulta") === 0,
  "simulação local de consulta nomeada");

/* 4) impressão + índice + memo com invalidação */
const entries = [
  {id: "1", painel: 3, data: "2027-01-01", codigo_item: "00100", realizado: 1000},
  {id: "2", painel: 4, data: "2027-01-01", codigo_item: "100", realizado: 950},
  {id: "3", painel: 4, data: "2027-01-02", codigo_item: "200", realizado: 500}];
const imp1 = esc2ImpressaoDados(entries, {});
ok(imp1 === esc2ImpressaoDados(entries.slice(), {}), "impressão estável");
const alterado = entries.map(e => Object.assign({}, e));
alterado[0].realizado = 1001;
ok(esc2ImpressaoDados(alterado, {}) !== imp1, "mudou valor, mudou impressão");
const indice = esc2IndiceEntries(entries);
ok(indice.total === 3 && indice.porPainel[4].length === 2
  && indice.porData["2027-01-01"].length === 2
  && indice.porCodigo["100"].length === 2, "índice por painel/data/SKU");
let construcoes = 0;
const m1 = esc2MemoIndice(null, imp1, () => { construcoes++; return indice; });
const m2 = esc2MemoIndice(m1.cache, imp1, () => { construcoes++; return null; });
ok(!m1.reutilizado && m2.reutilizado && construcoes === 1
  && m2.cache.reutilizacoes === 1, "memo reutiliza com mesma impressão");
const m3 = esc2MemoIndice(m2.cache, "outra", () => { construcoes++; return indice; });
ok(!m3.reutilizado && construcoes === 2 && m3.cache.construcoes === 2,
  "impressão nova reconstrói");

/* 5) delta desde ontem (hoje 2027-01-02, desde 2027-01-01) */
const delta = esc2DeltaDesdeOntem([
  {created_at: "2027-01-02T08:00:00Z"},
  {created_at: "2026-12-20T08:00:00Z", updated_at: "2027-01-01T10:00:00Z"},
  {created_at: "2026-12-20T08:00:00Z", updated_at: "2026-12-21T10:00:00Z"},
  {}],
  [{updated_at: "2027-01-02T07:00:00Z"}, {updated_at: "2026-12-01T07:00:00Z"}],
  {diarizado: [{updated_at: "2027-01-01T06:00:00Z"}], sop: []},
  "2027-01-02");
ok(delta.desde === "2027-01-01" && delta.novos === 1 && delta.editados === 1
  && delta.semCarimbo === 1, "delta lançamentos");
ok(delta.ocorrenciasMudaram === 1 && delta.basesRecentes.diarizado === 1,
  "delta ocorrências e bases");

/* 6) buracos: 7 dias de 2027-01-02; diarização só em 02 e 03;
   S&OP jan: SKU 100 saldo 10000-4000=6000 sem dia futuro;
   SKU 200 saldo 5000-1000=4000 com dia futuro; SKU 300 saldo 0. */
const buracos = esc2BuracosDiarizacao([
  {data: "2027-01-02", codigo_item: "200", kg: 800},
  {data: "2027-01-03", codigo_item: "200", kg: 700}],
  [{mes: "2027-01", codigo_item: "100", planejado_kg: 10000, real_kg: 4000},
   {mes: "2027-01", codigo_item: "200", planejado_kg: 5000, real_kg: 1000},
   {mes: "2027-01", codigo_item: "300", planejado_kg: 1000, real_kg: 1000},
   {mes: "2026-12", codigo_item: "100", planejado_kg: 99999, real_kg: 0}],
  "2027-01-02");
ok(buracos.horizonte.length === 7 && buracos.horizonte[6] === "2027-01-08",
  "horizonte hoje+6");
ok(buracos.diasSemDiarizacao.length === 5, "5 dias sem diarização");
ok(buracos.skuSaldoSemDia.length === 1
  && buracos.skuSaldoSemDia[0].codigo === "100"
  && buracos.skuSaldoSemDia[0].saldoKg === 6000, "SKU com saldo sem dia");

/* 7) foto defasada: hoje 2027-01-10, limite 3d.
   SKU 100 última 2027-01-09 (1d, ok); SKU 200 última 2027-01-02 (8d). */
const foto = esc2FotoDefasada([
  {codigo_item: "100", data_ref: "2027-01-05"},
  {codigo_item: "200", data_ref: "2027-01-02"}],
  [{codigo_item: "00100", snapshot_data: "2027-01-09"}],
  "2027-01-10", 3);
ok(foto.linhas.length === 2 && foto.defasadas === 1, "1 foto defasada");
ok(foto.linhas[0].codigo === "200" && foto.linhas[0].idadeDias === 8
  && foto.linhas[0].defasada, "mais velha primeiro, idade 8d");
ok(foto.linhas[1].ultimaFoto === "2027-01-09" && !foto.linhas[1].defasada,
  "vale a foto mais recente entre Brasil e Unidade");

/* 8) rejeitadas do Master com motivo e célula original segura */
const rej = esc2RejeitadasMasterCsv({
  diarizado: {invalidos: [
    {linha: 4, erros: ["data inválida"], celulas: ["32/13/2027", "100", "500"]},
    {linha: 9, erros: ["kg vazio/inválido"], celulas: ["2027-01-02", "200", "=SOMA(A1)"]}]},
  sop: {invalidos: []}},
  {diarizado: {aba: "Diarização"}, sop: {aba: "S&OP"}});
ok(rej.total === 2, "2 rejeitadas");
ok(rej.csv.indexOf('"Diarização";"4";"data inválida"') > -1, "aba/linha/motivo no CSV");
ok(rej.csv.indexOf("'=SOMA") > -1, "fórmula neutralizada no CSV de correção");

/* 9) rendimento SKU: SKU 100 com 5 dias pareados 1000->950 = 95%;
   SKU 200 com 2 dias pareados = amostra insuficiente, sem %. */
const rendEntries = [];
for (let d = 1; d <= 5; d++) {
  rendEntries.push({painel: 3, data: "2027-01-0" + d, codigo_item: "100", realizado: 200});
  rendEntries.push({painel: 4, data: "2027-01-0" + d, codigo_item: "100", realizado: 190});
}
for (let d = 1; d <= 2; d++) {
  rendEntries.push({painel: 3, data: "2027-01-0" + d, codigo_item: "200", realizado: 500});
  rendEntries.push({painel: 4, data: "2027-01-0" + d, codigo_item: "200", realizado: 600});
}
const rend = esc2RendimentoSku(rendEntries, "2027-01", 5);
const r100 = rend.filter(r => r.codigo === "100")[0];
const r200 = rend.filter(r => r.codigo === "200")[0];
perto(r100.rendimento, 95, "rendimento SKU com amostra = 95%");
ok(r100.diasPareados === 5 && r100.conclusao === "conclui", "guarda satisfeita");
ok(r200.rendimento === null && r200.conclusao === "amostra insuficiente",
  "sem amostra não conclui, mesmo acima de 100%");

/* 10) idade do backup */
const agora = Date.parse("2027-01-10T12:00:00Z");
ok(esc2IdadeBackup(null, agora, 7).velho, "sem registro = aviso");
const bk = esc2IdadeBackup({gerado_em: "2027-01-08T12:00:00Z",
  verificado_em: "2027-01-08T12:05:00Z"}, agora, 7);
ok(bk.tem && bk.idadeDias === 2 && !bk.velho && bk.verificado, "backup de 2d verificado");
ok(esc2IdadeBackup({gerado_em: "2026-12-20T12:00:00Z"}, agora, 7).velho,
  "backup velho avisa");

/* travas de integração no HTML (sem executar a tela) */
ok(html.indexOf('["confiabilidade","Confiabilidade PCP","shield"]') > -1, "nav tem Confiabilidade");
ok(html.indexOf("esc2FilaSincronizaveis(filaOffline(),S.user.id)") > -1,
  "sincronização usa a trava de legado");
ok(html.indexOf("btnRejeitadasMasterPrev") > -1, "prévia Master exporta rejeitadas");
ok(html.indexOf("esc2RegistrarBackup(b,false)") > -1, "exportar backup registra idade");
const gate = fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "gate.yml"), "utf8");
ok(gate.indexOf("node tests/test_noite_20270101.js") > -1, "gate roda suíte da noite");
ok(gate.indexOf("node tests/test_confiabilidade_20270102.js") > -1, "gate roda esta suíte");

console.log("Confiabilidade 2027-01-02: " + n + " verificações OK");
