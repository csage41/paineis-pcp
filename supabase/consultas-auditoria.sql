-- Painéis PCP — auditoria de RLS (SOMENTE LEITURA)
-- Rodar no SQL Editor do Supabase. Nenhuma consulta altera dados.

-- 1) RLS ligado em todas as tabelas do schema public?
select relname as tabela, relrowsecurity as rls_ligado, relforcerowsecurity as rls_forcado
from pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r'
order by relname;

-- 2) Políticas existentes: tabela, comando, papéis e condições
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, cmd, policyname;

-- 3) Grants diretos para anon/authenticated (anon não deveria ter nada nas tabelas de dados)
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;

-- 4) Funções RPC: quem executa e se rodam como dono (security definer)
select p.proname as funcao,
       p.prosecdef as security_definer,
       pg_get_function_identity_arguments(p.oid) as argumentos
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname;

-- 5) Colunas reais de cada tabela (para versionar o schema no Git)
select table_name, ordinal_position, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
order by table_name, ordinal_position;
