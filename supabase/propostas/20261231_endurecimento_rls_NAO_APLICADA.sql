-- PROPOSTA DE ENDURECIMENTO — NAO APLICADA (auditoria de 2026-12-31)
-- Revisar e testar antes de aplicar. Nada aqui foi executado no banco.

-- 1) automacao_execucoes: hoje qualquer usuario logado le todas as execucoes
--    (politica leitura_automacoes: auth.uid() is not null). Restringir ao dono
--    e a quem pode ler os dados dele. Exige coluna user_id na tabela ou
--    restricao ao perfil administrador; confirmar o desenho antes.
-- drop policy leitura_automacoes on public.automacao_execucoes;
-- create policy leitura_automacoes on public.automacao_execucoes
--   for select using (fn_pode_ler(<user_id_do_dono>));

-- 2) Funcoes security definer executaveis por anon: revogar de quem nao chama.
revoke execute on function public.fn_auditar_lancamento() from public, anon, authenticated;
revoke execute on function public.fn_consolidacao_diaria() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.fn_pode_ler(uuid) from public, anon;
-- fn_resgatar_convite e fn_vincular_por_email precisam de authenticated
-- (o corpo ja exige login); revogar apenas anon/public:
revoke execute on function public.fn_resgatar_convite(text) from public, anon;
revoke execute on function public.fn_vincular_por_email(text, text) from public, anon;

-- 3) fn_vincular_por_email: hoje qualquer usuario logado vincula qualquer
--    outro usuario a si e sobrescreve o perfil existente dele. Exigir que o
--    chamador seja administrador (perfil ativo com dono_id nulo ou proprio)
--    e nao sobrescrever perfil ativo de outro dono. Confirmar antes se o
--    administrador tem linha em perfis; se nao tiver, criar a linha dele.

-- 4) fn_touch_ocorrencia sem search_path fixo:
alter function public.fn_touch_ocorrencia() set search_path = public;

-- 5) Grants de tabela: anon tem todos os privilegios e so o RLS barra.
--    Revogar anon das tabelas de dados (o app sem login nao le nada):
-- revoke all on all tables in schema public from anon;
