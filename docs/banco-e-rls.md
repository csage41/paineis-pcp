# Banco e RLS — Painéis PCP

Documento de referência do que o `index.html` espera do Supabase.
Levantado a partir do código em 2026-12-31. **Não é o schema real**: as políticas
vivem só no painel do Supabase e ainda não estão versionadas. O passo seguinte é
exportar o schema real (ver fim deste documento) e guardar em `supabase/migrations/`.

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

## Auditar e versionar (próximo passo)

1. No SQL Editor do Supabase, rodar [`../supabase/consultas-auditoria.sql`](../supabase/consultas-auditoria.sql)
   (somente leitura) e conferir: RLS ligado em todas as tabelas, políticas por
   tabela/comando/papel, grants de `anon`, funções `security definer`.
2. Exportar o schema real e salvar em `supabase/migrations/` neste repositório,
   para o banco ser reconstruível a partir do Git.
3. Rodar `python3 tests/smoke.py --online` e confirmar 0 linhas sem login.
