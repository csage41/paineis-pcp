-- Endurecimento RLS aplicado em 2026-12-31 (aprovado pelo Junior).
-- Origem: supabase/propostas/20261231_endurecimento_rls_NAO_APLICADA.sql
-- (auditoria real do mesmo dia). Sem escrita em dados; so DDL/politicas/grants.

-- 1) automacao_execucoes: a tabela nao tem user_id (historico global das
--    automacoes do dono). Antes qualquer usuario logado lia tudo, e o
--    cadastro e aberto. Agora so le quem tem perfil ativo (administrador
--    ou consulta vinculada); conta nova sem vinculo nao le nada.
drop policy leitura_automacoes on public.automacao_execucoes;
create policy leitura_automacoes on public.automacao_execucoes
  for select using (
    exists (
      select 1 from public.perfis p
      where p.user_id = auth.uid() and p.ativo
    )
  );

-- 2) fn_vincular_por_email: exigir chamador administrador (perfil ativo com
--    dono_id nulo ou proprio) e nao sobrescrever perfil ativo de outro dono
--    nem rebaixar outro administrador.
create or replace function public.fn_vincular_por_email(p_email text, p_papel text default 'consulta'::text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_id uuid;
  v_existente public.perfis%rowtype;
begin
  if auth.uid() is null then return 'sem_login'; end if;
  if not exists (
    select 1 from public.perfis p
    where p.user_id = auth.uid() and p.ativo
      and (p.dono_id is null or p.dono_id = p.user_id)
  ) then
    return 'sem_permissao';
  end if;
  if p_papel not in ('consulta','pcp','gestao','lideranca') then return 'papel_invalido'; end if;
  select id into v_id from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then return 'usuario_nao_encontrado'; end if;
  if v_id = auth.uid() then return 'proprio_usuario'; end if;
  select * into v_existente from public.perfis where user_id = v_id;
  if found and v_existente.ativo then
    if v_existente.dono_id is null or v_existente.dono_id = v_id then
      return 'usuario_administrador';
    end if;
    if v_existente.dono_id <> auth.uid() then
      return 'ja_vinculado_outro_dono';
    end if;
  end if;
  insert into public.perfis (user_id, email, papel, dono_id, ativo)
  values (v_id, lower(trim(p_email)), p_papel, auth.uid(), true)
  on conflict (user_id) do update
    set email = excluded.email, papel = excluded.papel,
        dono_id = excluded.dono_id, ativo = true;
  insert into public.auditoria (user_id, acao, detalhe)
  values (auth.uid(), 'usuario_vinculado', lower(trim(p_email)) || ' vinculado como ' || p_papel);
  return 'ok';
end
$function$;

-- 3) Funcoes internas/trigger: ninguem chama via API.
revoke execute on function public.fn_auditar_lancamento() from public, anon, authenticated;
revoke execute on function public.fn_consolidacao_diaria() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.fn_touch_ocorrencia() from public, anon, authenticated;

-- 4) RPCs do app e fn_pode_ler (usada nas politicas): authenticated mantem,
--    anon/public perdem. O corpo das RPCs ja exige login.
revoke execute on function public.fn_pode_ler(uuid) from public, anon;
revoke execute on function public.fn_resgatar_convite(text) from public, anon;
revoke execute on function public.fn_vincular_por_email(text, text) from public, anon;

-- 5) fn_touch_ocorrencia com search_path fixo.
alter function public.fn_touch_ocorrencia() set search_path = public;

-- 6) Grants de tabela: anon perde tudo (app sem login nao le nada);
--    authenticated fica so com DML, sem truncate/references/trigger.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
