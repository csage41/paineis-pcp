#!/usr/bin/env python3
"""Teste de fumaça dos Painéis PCP.

Uso:
    python3 tests/smoke.py            # estrutura + segredos (offline)
    python3 tests/smoke.py --online   # + leitura anônima nas tabelas

O modo --online usa só a chave publishable que já está no index.html e
confere status/contagem de linhas. Nenhum dado é impresso.
Esperado sem login: 0 linhas em toda tabela (RLS segurando).
"""
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
FALHAS = []


def check(nome, ok, detalhe=""):
    print(("OK   " if ok else "FALHA") + f"  {nome}" + (f" — {detalhe}" if detalhe else ""))
    if not ok:
        FALHAS.append(nome)


def main():
    index = ROOT / "index.html"
    check("index.html existe", index.exists())
    html = index.read_text(errors="ignore") if index.exists() else ""

    for nome in ["manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png", "README.md"]:
        check(f"{nome} existe", (ROOT / nome).exists())

    try:
        manifest = json.loads((ROOT / "manifest.webmanifest").read_text())
        check("manifest é JSON válido com nome e ícones",
              bool(manifest.get("name")) and bool(manifest.get("icons")))
    except Exception as e:
        check("manifest é JSON válido com nome e ícones", False, str(e))

    sw = (ROOT / "sw.js").read_text(errors="ignore")
    check("sw.js tem versão de cache", bool(re.search(r"paineis-pcp-v\d+", sw)))
    check("sw.js não cacheia outra origem (Supabase fora do cache)",
          "url.origin !== self.location.origin" in sw)

    check("sem chave secreta (sb_secret) no código", "sb_secret_" not in html)
    check("sem JWT embutido no código", not re.search(r"eyJ[A-Za-z0-9_-]{20,}\.", html))
    check("service_role só como aviso, nunca como valor",
          not re.search(r"service_role\s*[:=]\s*['\"][^'\"]+['\"]", html))
    check("sem script externo (app autossuficiente)",
          not re.search(r"<script[^>]+src=", html))
    check("painéis definidos (PANELS)", "PANELS=[" in html.replace(" ", ""))
    check("URL do Supabase é https", bool(re.search(r'url:"https://[a-z0-9]+\.supabase\.co"', html)))

    # Regressão: painel "Colar fechamento" (publicado em aff5461, 2026-12-31).
    # Se uma edição a partir de cópia antiga apagar a funcionalidade, este
    # teste falha antes de publicar. Ver docs/COORDENACAO.md.
    check("colar fechamento: menu Operação tem o item",
          '["colar","Colar fechamento","upload"]' in html)
    check("colar fechamento: seção do parser presente",
          "/* ---------- colar fechamento" in html)
    for fn in ["cfInterpretar", "cfInterpretarMensagem", "cfDividirMensagens",
               "cfLancarLote", "cfHash", "cfDup", "cfAlertas"]:
        check(f"colar fechamento: função {fn} presente",
              f"function {fn}(" in html)
    check("colar fechamento: dedupe por hash gravado no lançamento",
          "extra.hash" in html and "cfHash(" in html)
    check("colar fechamento: autolançamento usa entryPayload/postLancamentos",
          "postLancamentos(entries.map(entryPayload))" in html)
    check("colar fechamento: desfazer último lote presente",
          "Desfazer último lote" in html)
    check("colar fechamento: teste do parser existe",
          (ROOT / "tests" / "test_colar_fechamento.js").exists())

    hub_doc = ROOT / "docs" / "hub-fechamentos-whatsapp.md"
    check("docs/hub-fechamentos-whatsapp.md existe", hub_doc.exists())
    hub_txt = hub_doc.read_text(errors="ignore") if hub_doc.exists() else ""
    check("hub doc mantém a rota colar-e-lançar como principal",
          "colar-e-lançar (rota principal)" in hub_txt
          and "Colar fechamento" in hub_txt)

    # Escritório PCP 2027-01-01: Central do Dia + Manual (10 melhorias).
    check("central do dia: teste das funções puras existe",
          (ROOT / "tests" / "test_central_dia.js").exists())
    check("noite 2027-01-01: suíte existe",
          (ROOT / "tests" / "test_noite_20270101.js").exists())
    check("interface: suíte das ondas 5-9 existe",
          (ROOT / "tests" / "test_interface.js").exists())
    check("central do dia: nav Inteligência tem o item",
          '["central_dia","Auditoria do Dia","pulse"]' in html)
    check("manual: nav Sistema tem o item (visível p/ consulta)",
          '["manual","Como usar (manual)","eye"]' in html)
    check("central do dia: snapshot da diarização é botão do admin",
          "Registrar snapshot da diarização" in html
          and "pcp_diarizacao_snapshot" in html)
    check("central do dia: proveniência registrada na Importação Master",
          "cdRegistrarProvenienciaMaster(resultado)" in html)
    check("central do dia: manifesto gerado na exportação Excel/CSV",
          html.count("cdRegistrarManifesto({") >= 3
          and "Manifesto da exportação" in html)
    check("acessibilidade: focus trap genérico armado",
          "cdArmarFocusTrap()" in html and "cdTrapKeydown" in html)
    check("proposta snapshot diarização existe e é NÃO APLICADA",
          (ROOT / "supabase" / "propostas"
           / "20270101_snapshot_diarizacao_NAO_APLICADA.sql").exists())

    coord_doc = ROOT / "docs" / "COORDENACAO.md"
    check("docs/COORDENACAO.md existe", coord_doc.exists())
    coord_txt = coord_doc.read_text(errors="ignore") if coord_doc.exists() else ""
    check("coordenação registra o painel colar fechamento (aff5461)",
          "aff5461" in coord_txt and "Colar fechamento" in coord_txt)

    if "--online" in sys.argv:
        url = re.search(r'url:"(https://[a-z0-9]+\.supabase\.co)"', html).group(1)
        key = re.search(r'key:"(sb_publishable_[A-Za-z0-9_-]+)"', html).group(1)
        tabelas = ["lancamentos", "skus", "ocorrencias", "perfis", "convites",
                   "auditoria", "configuracoes", "alerta_feedback",
                   "automacao_execucoes", "fechamentos_mensais"]
        for tabela in tabelas:
            req = urllib.request.Request(
                f"{url}/rest/v1/{tabela}?select=*&limit=1",
                headers={"apikey": key, "Authorization": f"Bearer {key}"})
            try:
                with urllib.request.urlopen(req, timeout=15) as resp:
                    linhas = len(json.loads(resp.read().decode(errors="ignore")))
                    check(f"anon lê 0 linhas em {tabela}", linhas == 0,
                          f"status {resp.status}, linhas {linhas}")
            except urllib.error.HTTPError as e:
                check(f"anon lê 0 linhas em {tabela}", e.code in (401, 403),
                      f"status {e.code}")
            except Exception as e:
                check(f"anon lê 0 linhas em {tabela}", False, type(e).__name__)

    try:
        _feat = json.loads((ROOT / "tests" / "features.json").read_text(encoding="utf-8"))
        for _v in _feat.get("views", []):
            check(f"manifesto: view {_v}", f'"{_v}"' in html)
        for _f in _feat.get("funcoes", []):
            check(f"manifesto: função {_f}", f"function {_f}" in html)
        for _m in _feat.get("marcadores", []):
            check(f"manifesto: marcador {_m}", _m in html)
    except Exception as _e:
        check("manifesto features.json legível", False, str(_e))

    print()
    if FALHAS:
        print(f"{len(FALHAS)} falha(s): {', '.join(FALHAS)}")
        return 1
    print("Tudo certo.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
