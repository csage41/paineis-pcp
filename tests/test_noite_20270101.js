#!/usr/bin/env node
/* Testes da noite 2027-01-01 (empresa da Nina, 20:00): backup completo e
   validado, restore seguro, dedupe de importação, datas de calendário,
   erro de rede/fila offline, lote persistido, cobertura de meta,
   qualidade aceita local, registro de envio local e fechamento.
   Extrai as funções puras do index.html — nada de lógica replicada aqui.
   Fixtures 100% sintéticas; nenhum dado de operação. */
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
/* dependências reais das puras da noite */
(0, eval)(funcao("cfHash"));
(0, eval)(funcao("chaveUnicidade"));
(0, eval)(secao("/* ---------- noite 2027-01-01: funções puras",
                "/* ---------- importação fácil ---------- */"));

/* --- datas de calendário: impossível não passa, bissexto passa --- */
ok(dataCalendarioValida("2028-02-29"), "29/02 em ano bissexto é válido");
ok(!dataCalendarioValida("2027-02-29"), "29/02 em ano comum é inválido");
ok(!dataCalendarioValida("2027-02-31"), "31/02 é inválido");
ok(!dataCalendarioValida("2027-04-31"), "31/04 é inválido");
ok(dataCalendarioValida("2027-01-31"), "31/01 é válido");
ok(!dataCalendarioValida("2027-13-01"), "mês 13 é inválido");
ok(!dataCalendarioValida("31/01/2027"), "formato não-ISO não passa na pura");
ok(mesCalendarioValido("2027-12") && !mesCalendarioValido("2027-13")
   && !mesCalendarioValido("2027-00"), "mês válido só de 01 a 12");

/* --- erro de rede: queda/timeout enfileira, HTTP não --- */
ok(ehErroRede({offline: true, message: "Sem conexão com o servidor"}),
   "offline=true do supaFetch é erro de rede");
ok(ehErroRede({offline: true, message: "A rede demorou demais (10s)"}),
   "timeout marcado offline é erro de rede");
ok(!ehErroRede({status: 403, message: "Sessão expirada ou sem permissão (403)"}),
   "403 não enfileira");
ok(!ehErroRede({status: 500, message: "Servidor indisponível (500)"}),
   "500 com resposta não enfileira como queda");
ok(ehErroRede(new Error("Failed to fetch")), "fallback pelo texto antigo");
ok(!ehErroRede(null) && !ehErroRede(new Error("outro erro")), "erro comum não enfileira");

/* --- backup v2: completo, contagens e checksum conferem --- */
const estado = {
  entries: [{painel: 3, data: "2027-01-01", classe: "Cozidas", meta: 100, realizado: 90}],
  skus: [{cod_item: "1.001", nome_item: "Sintético"}],
  cfg: {aderencia_min: 90}, ocorrencias: [], feedback: [],
  bases: {sop: [{mes: "2027-01", codigo_item: "1.001", planejado_kg: 10, real_kg: 9}],
          diarizado: [], realizado: [], estoque_brasil: [], estoque_unidade: [],
          formulacao: [], consumo_mp: []},
  fechamentos: [{mes: "2026-12", status: "fechado", snapshot: {}}]
};
const bk = montarBackup(estado, "local", "2027-01-01T23:00:00.000Z");
ok(bk.versao === 2 && bk.bases.sop.length === 1 && bk.fechamentos.length === 1,
   "backup v2 inclui bases e fechamentos");
ok(bk.contagens.lancamentos === 1 && bk.contagens.base_sop === 1
   && bk.contagens.fechamentos === 1, "contagens do backup conferem");
ok(validarBackup(bk).ok, "backup íntegro valida");
const adulterado = JSON.parse(JSON.stringify(bk));
adulterado.lancamentos[0].realizado = 999;
ok(!validarBackup(adulterado).ok, "valor alterado quebra o checksum");
const v1 = {versao: 1, lancamentos: estado.entries, skus: []};
const vv1 = validarBackup(v1);
ok(vv1.ok && vv1.avisos.length === 1, "backup v1 antigo valida com aviso honesto");
ok(!validarBackup({lancamentos: "não-lista"}).ok, "lancamentos não-lista é recusado");
ok(!validarBackup({lancamentos: [{painel: 99, data: "2027-01-01"}]}).ok,
   "painel inexistente é recusado antes do DELETE");
ok(!validarBackup({lancamentos: [{painel: 3, data: "2027-02-31"}]}).ok,
   "data impossível no backup é recusada");
ok(!validarBackup({lancamentos: [{painel: 3, data: "2027-01-01", meta: -5}]}).ok,
   "meta negativa no backup é recusada");
ok(!validarBackup(null).ok && !validarBackup([1, 2]).ok, "não-objeto é recusado");

/* --- dedupe de importação: arquivo, existente e legítimo diferente --- */
const painel = {id: 3, item: false, tipoOpcoes: null, classes: ["Cozidas"]};
function linha(meta, real) {
  return {erros: [], entry: {painel: 3, data: "2027-01-01", turno: "1º turno",
    classe: "Cozidas", meta: meta, realizado: real, kg: null, codigo_item: null}};
}
const rows = [linha(100, 90), linha(100, 90), linha(100, 95), linha(200, 180)];
impClassificarDuplicadas(rows,
  [{painel: 3, data: "2027-01-01", turno: "1º turno", classe: "Cozidas",
    meta: 200, realizado: 180, kg: null, codigo_item: null}], painel);
ok(rows[0].duplicada === null, "primeira linha entra");
ok(rows[1].duplicada === "arquivo", "repetida no arquivo sai da importação");
ok(rows[2].duplicada === null, "mesma chave com valor diferente é legítima e entra");
ok(rows[3].duplicada === "existente", "igual a lançamento existente sai (reimportar não duplica)");
const comErro = [{erros: ["data inválida"], entry: linha(1, 1).entry}];
impClassificarDuplicadas(comErro, [], painel);
ok(comErro[0].duplicada === null, "linha com erro não ganha selo de duplicada");


/* --- fila offline: remoção por id, falha registrada, dono, permanente --- */
let fila = [{client_uuid: "a", dono_id: "u1"}, {client_uuid: "b", dono_id: "u1"},
            {client_uuid: "c", dono_id: "u2"}];
ok(filaRemoverPorUuid(fila, "b").map(x => x.client_uuid).join() === "a,c",
   "remoção por client_uuid não remove o vizinho");
fila = filaRegistrarFalha(fila, "a", "violates check constraint",
  "2027-01-01T23:10:00.000Z", true);
ok(fila[0].tentativas === 1 && fila[0].travado === true
   && /check/.test(fila[0].ultimo_erro), "falha permanente registra tentativa e trava o item");
ok(fila[1].tentativas == null, "falha de um item não marca os outros");
const part = filaDoDono(fila, "u1");
ok(part.meus.length === 2 && part.outros.length === 1,
   "fila de outra conta não sincroniza na conta atual");
ok(filaDoDono([{client_uuid: "x"}], "u1").meus.length === 1,
   "item antigo sem dono continua do usuário atual");
ok(filaErroPermanente({status: 422}) && filaErroPermanente({status: 400}),
   "4xx de validação é permanente");
ok(!filaErroPermanente({status: 401}) && !filaErroPermanente({status: 403})
   && !filaErroPermanente({status: 429}) && !filaErroPermanente({status: 500})
   && !filaErroPermanente({offline: true}),
   "sessão, limite, 5xx e rede são transitórios");

/* --- lote persistido: expira, dono confere, formato podre é ignorado --- */
const agora = Date.parse("2027-01-05T12:00:00.000Z");
ok(lotePersistidoFiltrar({ids: [1, 2], criado_em: "2027-01-01T20:00:00.000Z",
     dono_id: "u1"}, agora, "u1").length === 2, "lote de 4 dias ainda desfaz");
ok(lotePersistidoFiltrar({ids: [1], criado_em: "2026-12-20T20:00:00.000Z",
     dono_id: "u1"}, agora, "u1").length === 0, "lote com mais de 7 dias expira");
ok(lotePersistidoFiltrar({ids: [1], criado_em: "2027-01-04T20:00:00.000Z",
     dono_id: "u2"}, agora, "u1").length === 0, "lote de outra conta não aparece");
ok(lotePersistidoFiltrar(null, agora, "u1").length === 0
   && lotePersistidoFiltrar({ids: "x"}, agora, "u1").length === 0,
   "registro corrompido é ignorado sem quebrar");


/* --- cobertura de meta: pareada × atual, kg sem meta visível --- */
let cov = coberturaMetaDados([
  {meta: 100, realizado: 90}, {meta: null, realizado: 50},
  {meta: 0, realizado: 10}]);
ok(cov.realComMeta === 90 && cov.realSemMeta === 60 && cov.nSemMeta === 2,
   "kg com e sem meta separados");
ok(Math.abs(cov.aderPareada - 90) < 1e-9, "aderência pareada = 90%");
ok(Math.abs(cov.aderAtual - 150) < 1e-9, "aderência atual inflada = 150% nomeada");
ok(Math.abs(cov.coberturaPct - 60) < 1e-9, "cobertura em kg = 60%");
cov = coberturaMetaDados([{meta: null, realizado: 50}]);
ok(cov.aderPareada === null && cov.coberturaPct === 0,
   "sem nenhuma meta: pareada é null, nunca 0% inventado");

/* --- sem meta agrupado por painel/classe --- */
const grupos = semMetaAgrupado([
  {painel: 3, classe: "Cozidas", data: "2027-01-02", meta: null, realizado: 30, id: 2},
  {painel: 3, classe: "Cozidas", data: "2027-01-01", meta: 0, realizado: 20, id: 1},
  {painel: 3, classe: "Granel", data: "2027-01-01", meta: 100, realizado: 90, id: 3},
  {painel: 15, classe: null, data: "2027-01-01", meta: null, realizado: null, id: 4}
], {3: {curto: "Embutimento", metaReal: true}, 15: {curto: "Reprocesso", metaReal: false}});
ok(grupos.length === 1 && grupos[0].n === 2 && grupos[0].kg === 50
   && grupos[0].maisAntigo === "2027-01-01" && grupos[0].entryId === 1,
   "grupo sem meta soma kg, conta e aponta o mais antigo");

/* --- aceite local: vigente 30 dias, valor mudado volta --- */
const item = {tipo: "sem_meta", titulo: "X — 2 sem meta", detalhe: "50 kg"};
const ass = qualAssinatura(item);
const aceitos = {}; aceitos[ass] = {quando: "2027-01-01T20:00:00.000Z"};
ok(qualAceiteVigente(aceitos, ass, Date.parse("2027-01-20T20:00:00.000Z")),
   "aceite vigente dentro de 30 dias");
ok(!qualAceiteVigente(aceitos, ass, Date.parse("2027-02-15T20:00:00.000Z")),
   "aceite expira depois de 30 dias");
const itemMudou = {tipo: "sem_meta", titulo: "X — 3 sem meta", detalhe: "80 kg"};
ok(qualAssinatura(itemMudou) !== ass
   && !qualAceiteVigente(aceitos, qualAssinatura(itemMudou),
        Date.parse("2027-01-20T20:00:00.000Z")),
   "valor mudou: assinatura muda e o achado volta para a fila");

/* --- registro de envio local: hash do texto final --- */
const e1 = registroEnvioNovo("email", "texto sintético", "2027-01-01T21:00:00.000Z");
const e2 = registroEnvioNovo("email", "texto sintético", "2027-01-01T22:00:00.000Z");
const e3 = registroEnvioNovo("email", "texto editado", "2027-01-01T22:00:00.000Z");
ok(e1.hash === e2.hash && e1.hash !== e3.hash && e1.chars === 15,
   "mesmo texto mesmo hash; editado muda o hash");

/* --- fechamento: checklist e divergência congelado × atual --- */
const chk = checklistFechamentoDados([
  {data: "2027-01-01", meta: 100, realizado: 90},
  {data: "2027-01-01", meta: null, realizado: 10},
  {data: "2027-01-03", meta: 100, realizado: 95},
  {data: "2026-12-31", meta: null, realizado: 999}
], "2027-01");
ok(chk.diasComLancamento === 2 && chk.ultimoDia === "2027-01-03"
   && chk.kgSemMeta === 10 && chk.nSemMeta === 1,
   "checklist conta dias e kg sem meta só do mês");
const divs = divergenciaFechamentoDados(
  {mes: "2026-12", gerado_em: "x", sop: {ader: 90, real: 900}, check: {gap: 10}},
  {mes: "2026-12", gerado_em: "y", sop: {ader: 92, real: 900}, check: {gap: 10}});
ok(divs.length === 1 && divs[0].campo === "sop.ader" && divs[0].de === 90
   && divs[0].para === 92, "divergência nomeia só o campo que mudou");
ok(divergenciaFechamentoDados({sop: {ader: 90}}, {sop: {ader: 90}}).length === 0,
   "congelado igual ao atual: nenhuma divergência");


/* --- pendência por classe: leitura sem obrigação presumida --- */
const pc = pendenciasClasseDados(
  {id: 4, classes: ["Cozidas", "Granel", "PAS"]},
  [{painel: 4, classe: "Cozidas", turno: "1º turno"},
   {painel: 4, classe: "PAS", turno: "2º turno"},
   {painel: 3, classe: "Granel", turno: "1º turno"}]);
ok(pc.presentes.join() === "Cozidas,PAS" && pc.faltantes.join() === "Granel"
   && pc.turnos.length === 2, "presentes/faltantes/turnos do dia por classe");
ok(pendenciasClasseDados({id: 15, classes: null}, []) === null,
   "painel sem classes: não aplicável, sem pendência inventada");

/* --- Master parcial: lote rotulado, parcial nunca vira sucesso/falha total --- */
let rm = resumoMasterParcial([
  {aba: "sop", ok: true}, {aba: "diarizado", ok: false, erro: "tabela ausente"},
  {aba: "sop", ok: true}]);
ok(!rm.completo && rm.lotesOk === 2 && rm.lotesTotal === 3
   && rm.abasOk.join() === "sop" && rm.abasFalha.diarizado === "tabela ausente",
   "parcial nomeia o que entrou e o que falhou");
rm = resumoMasterParcial([{aba: "sop", ok: true}]);
ok(rm.completo && rm.falhas.length === 0, "tudo ok é completo");
rm = resumoMasterParcial([]);
ok(rm.completo && rm.lotesTotal === 0, "sem lotes não inventa falha");

console.log("OK - " + n + " verificações da noite 2027-01-01");
