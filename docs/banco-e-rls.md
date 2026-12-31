# Banco e RLS — Painéis PCP

Documento de referência do banco. A primeira parte foi levantada do código;
a seção **Confirmado no banco** traz a auditoria real feita em 2026-12-31
(somente leitura de metadados) e o schema exportado está em
`supabase/migrations/20261231000000_baseline_schema_real.sql`.

## Acesso

- Auth por e-mail/senha (`/auth/v1/signup`, `/auth/v1/token`, `/auth/v1/logout`).
- Sessão (access + refresh token) guardada no `localStorage` (`pcp_sess`).
- REST direto (`/rest/v1/<tabela>`), sem SDK. Chave publishable no header `apikey`;
  token do usuário no `Authorization` quando logado.
- Sem login, o esperado é **0 linhas em toda tabela** (RLS sem política para `anon`).

## Papéis (modelo v3)

| Papel | Como é identificado | Pode |
|---|---|---|
| Administrador | `perfis` com `dono_id` nulo ou igual ao próprio `user_id`, `ativo = true` | Ler/escrever os próprios dados, gerenciar usuários e convites |
| Consulta | `perfis` com `dono_id` de outro usuário, `ativo = true` | Somente ler os dados do dono |
| Sem vínculo | Sem linha em `perfis` | Nada; resgatar convite |
| Revogado | `perfis.ativo = false` | Nada |

O front também tem um modo **fallback**: se a leitura de `perfis` falhar por
coluna/tabela inexistente (migração v3 não aplicada), o usuário segue como
administrador dos próprios dados e a tela avisa. Isso é tolerância a migração,
não permissão: quem manda continua sendo o RLS.

## Tabelas usadas pelo front

| Tabela | Uso no app | Escrita esperada |
|---|---|---|
| `lancamentos` | Lançamentos diários por painel (meta, realizado, paradas); exclusão lógica via `excluido_em` | Só o dono |
| `skus` | Base de itens (código, descrição, classe) | Só o dono |
| `ocorrencias` | Quadro de ocorrências e status | Só o dono |
| `perfis` | `user_id, email, papel, dono_id, ativo, created_at` | Admin gerencia; cada um lê o próprio |
| `convites` | Convites de consulta com código e validade | Só o dono (criar/cancelar) |
| `auditoria` | Registro de ações (`user_id, acao, detalhe`) | Insert do próprio usuário |
| `configuracoes` | Parâmetros por usuário (`chave, valor`) | Só o dono |
| `alerta_feedback` | Feedback sobre alertas | Insert do próprio usuário |
| `automacao_execucoes` | Histórico de automações (leitura, últimas 50) | Leitura do dono |
| `fechamentos_mensais` | Fechamento mensal com meta congelada | Só o dono |

## RPCs

| Função | Uso | Cuidado |
|---|---|---|
| `fn_resgatar_convite(p_codigo)` | Vincula o usuário logado como consulta do dono do convite | Deve validar código, validade, uso único e exigir login (`sem_login`, `convite_invalido_ou_expirado`) |
| `fn_vincular_por_email(...)` | Vínculo de perfil por e-mail | Conferir quem pode chamar: idealmente só admin |

## Matriz de políticas esperada (para conferir no painel)

Para cada tabela de dados (`lancamentos`, `skus`, `ocorrencias`, `configuracoes`,
`fechamentos_mensais`):

- `SELECT`: `auth.uid() = user_id` **ou** existe perfil ativo de consulta com
  `user_id = auth.uid()` e `dono_id = <user_id da linha>`.
- `INSERT/UPDATE/DELETE`: somente `auth.uid() = user_id`.
- Nenhuma política para o papel `anon`.

`perfis`: cada usuário lê a própria linha; admin lê/gerencia as linhas vinculadas
a ele. `convites`: só o dono. `auditoria`/`alerta_feedback`: insert com
`user_id = auth.uid()`, leitura só do dono.

## Confirmado no banco (auditoria real, 2026-12-31)

Método: MCP oficial do Supabase, escopo de projeto e `read_only=true`,
somente metadados; nenhuma linha de dado foi lida. Não havia migrations
registradas no projeto.

- **17 tabelas** em `public`, todas com **RLS ligado** (sem `force`): as 10
  usadas pelo front mais `base_sop`, `base_diarizado`, `base_realizado`,
  `base_estoque_brasil`, `base_estoque_unidade`, `base_formulacao` e
  `base_consumo_mp`.
- Tabelas de dados (`lancamentos`, `skus`, `ocorrencias`, `configuracoes`,
  `fechamentos_mensais` e as `base_*`): `SELECT` via `fn_pode_ler(user_id)`
  (dono ou consulta ativa vinculada); `INSERT/UPDATE/DELETE` só
  `auth.uid() = user_id`. Consulta não escreve. Confirmado.
- `convites`: tudo só do dono (`auth.uid() = dono_id`). `perfis`: leitura da
  própria linha ou pelo dono; `UPDATE` do dono sobre vinculados; sem política
  de `INSERT/DELETE` (só via funções). `auditoria` e `alerta_feedback`: tudo
  só do próprio usuário.
- `fn_pode_ler(dono)`: `auth.uid() = dono` ou perfil ativo com
  `dono_id = dono`. `fn_resgatar_convite`: exige login, convite não usado e
  não expirado, marca uso único com `for update`. Sem limite de tentativas.
- Triggers: auditoria em `lancamentos` e `updated_at` em `ocorrencias`.

### Endurecimento aplicado (2026-12-31)

Migration `supabase/migrations/20261231161000_endurecimento_rls.sql`,
aprovada pelo Junior e verificada depois em leitura + smoke test:

1. `automacao_execucoes` (sem `user_id`, historico global): `SELECT` so para
   quem tem perfil ativo (administrador ou consulta vinculada). Conta nova
   sem vinculo nao le mais o historico.
2. `fn_vincular_por_email`: exige chamador administrador (perfil ativo com
   `dono_id` nulo ou proprio, retorno `sem_permissao`), nao sobrescreve
   perfil ativo de outro dono (`ja_vinculado_outro_dono`) nem rebaixa outro
   administrador (`usuario_administrador`).
3. `EXECUTE` revogado de `public`/`anon` em todas as funcoes; funcoes
   internas/trigger (`fn_auditar_lancamento`, `fn_consolidacao_diaria`,
   `rls_auto_enable`, `fn_touch_ocorrencia`) tambem revogadas de
   `authenticated`. `fn_pode_ler`, `fn_resgatar_convite` e
   `fn_vincular_por_email` seguem executaveis por `authenticated` (uso real
   do app e das politicas).
4. Grants: `anon` sem privilegio algum nas tabelas; `authenticated` so com
   `select/insert/update/delete` (sem truncate/references/trigger).
5. `fn_touch_ocorrencia` com `search_path = public`.

Verificacao pos-aplicacao: advisors de seguranca sem os achados de `anon`
executando `security definer` nem de `search_path` mutavel (restam as 3
funcoes `security definer` de `authenticated` acima, intencionais, e a
protecao contra senha vazada do Auth, fora deste escopo); smoke `--online`
com 401/0 linhas nas 10 tabelas do front.

## Auditar de novo

1. Rodar [`../supabase/consultas-auditoria.sql`](../supabase/consultas-auditoria.sql)
   ou repetir a auditoria pelo MCP em modo somente leitura.
2. Toda mudança de banco vira migration nova em `supabase/migrations/`.
3. Rodar `python3 tests/smoke.py --online` e confirmar 0 linhas sem login.
