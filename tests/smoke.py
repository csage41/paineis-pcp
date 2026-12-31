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

    print()
    if FALHAS:
        print(f"{len(FALHAS)} falha(s): {', '.join(FALHAS)}")
        return 1
    print("Tudo certo.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
