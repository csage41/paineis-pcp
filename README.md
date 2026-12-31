# Painéis PCP

Plataforma de inteligência industrial em PWA: 14 painéis de processo, Planejamento,
Check de Metas e Torre de Controle, com lançamentos diários de produção, paradas,
ocorrências, base de SKUs, fechamento mensal e relatórios.

- **App publicado:** https://csage41.github.io/paineis-pcp/
- **Banco:** Supabase (Postgres + Auth + RLS), acessado via REST direto do navegador.
- **Sem build e sem dependências:** HTML/CSS/JS puro num arquivo só.

## Estrutura

| Arquivo | O que é |
|---|---|
| `index.html` | O app inteiro (telas, regras, acesso ao Supabase, fila offline) |
| `manifest.webmanifest` | Manifesto do PWA (nome, ícones, tema) |
| `sw.js` | Service worker: cache só da casca; dados do Supabase nunca entram em cache |
| `icon-192.png` / `icon-512.png` | Ícones do PWA |
| `docs/COORDENACAO.md` | **Leia antes de editar:** regras entre os dois Muses, o que cada um publicou e ponto de recuperação |
| `docs/banco-e-rls.md` | Modelo de acesso e políticas reais auditadas no Supabase |
| `docs/hub-fechamentos-whatsapp.md` | Hub de fechamentos: painel Colar fechamento no app (rota principal) e rotas automáticas futuras |
| `hub/parser_fechamento.py` | Esqueleto sintético da caixa de entrada futura; o parser real do colar-e-lançar vive no index.html |
| `supabase/migrations/` | Schema real versionado (baseline exportado em 2026-12-31) |
| `supabase/propostas/` | Correções de banco propostas e ainda não aplicadas |
| `supabase/consultas-auditoria.sql` | Consultas somente leitura para auditar RLS/políticas |
| `tests/smoke.py` | Teste de fumaça: estrutura, segredos e (opcional) leitura anônima |

## Rodar local

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```

O modo local (sem login) guarda tudo no `localStorage` do navegador e serve para
testar telas sem tocar no banco. O modo nuvem exige login e perfil vinculado.

## Papéis de acesso (modelo v3)

- **Administrador (dono):** lança, edita, apaga (exclusão lógica com desfazer),
  gerencia usuários e convites. É o dono dos dados (`user_id`).
- **Consulta:** perfil vinculado ao dono (`dono_id`); lê os dados do administrador
  e não altera nada. A tela esconde a escrita e o RLS do banco impõe o mesmo.
- **Sem vínculo / revogado:** nenhum dado é exibido; tela de aguardando vínculo
  com resgate de convite (`fn_resgatar_convite`).

Detalhes e matriz de políticas esperadas: [`docs/banco-e-rls.md`](docs/banco-e-rls.md).

## Segurança — regras que não se quebram

1. A chave embutida no `index.html` é a **publishable** (pública por desenho).
   Quem protege os dados é login + RLS. A chave **`service_role` nunca** entra
   no front, no repositório ou em conversa.
2. Toda tabela nova nasce com **RLS ativado** e política explícita.
   Sem política, ninguém lê — esse é o comportamento desejado.
3. Este repositório é **público**: nada de dado real de produção, meta interna
   ou nome de empresa em código, commit ou arquivo de exemplo.
4. Backup/exportação JSON é arquivo pessoal: não commitar (ver `.gitignore`).

## Antes de publicar

```bash
python3 tests/smoke.py                 # estrutura + segredos + regressões
python3 tests/smoke.py --online        # + leitura anônima nas tabelas (esperado: 0 linhas)
node tests/test_colar_fechamento.js    # parser do painel Colar fechamento
python3 tests/test_parser_fechamento.py
```

Se o smoke falhar depois da sua edição, você provavelmente apagou uma
funcionalidade existente (ex.: o painel Colar fechamento) ao editar a
partir de uma cópia antiga. Restaure antes de publicar — ver
[`docs/COORDENACAO.md`](docs/COORDENACAO.md).

Publicar = push na branch `main` (GitHub Pages serve a raiz do repositório).
Ao mudar a casca do PWA, atualizar a versão do cache em `sw.js`
(`paineis-pcp-vAAAAMMDD`) para o aparelho pegar a versão nova.

## Coordenação entre os dois Muses

O projeto é editado por duas contas do Muse (a Nina e a outra conta do Junior).
**Antes de editar, leia [`docs/COORDENACAO.md`](docs/COORDENACAO.md)** — lá
estão as regras completas, o que a Nina publicou em 2026-12-31 (incluindo o
painel Colar fechamento, commit `aff5461`) e a branch de segurança
`seguro-2026-12-31-colar-fechamento`. Resumo para não atropelar:

1. **GitHub é a fonte da verdade.** O outro Muse tem rotina de melhoria
   diária: ele salva/publica primeiro e a Nina trabalha sempre em cima do
   commit mais recente dele. A rotina dele roda por volta de 06:10–06:40
   (America/Sao_Paulo): a Nina evita publicar nesse intervalo e, depois das
   06:40, sincroniza com o commit do dia dele antes de trabalhar.
2. Commits pequenos e descritivos, um assunto por commit.
3. Nunca os dois alterando o mesmo arquivo ou o banco ao mesmo tempo.
4. Toda mudança de banco vira migration versionada em `supabase/migrations/`
   (proposta ainda não aplicada vai em `supabase/propostas/`, marcada).
5. Quem publicar avisa o Junior com o SHA do commit.
