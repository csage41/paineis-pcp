-- Baseline do schema real dos Paineis PCP, exportado em 2026-12-31
-- a partir dos metadados do Supabase (somente leitura, sem dados e sem segredos).
-- Nao havia migrations registradas no projeto; este arquivo e o ponto de partida
-- para reconstruir o banco. Revisar antes de aplicar num projeto novo:
-- depende do schema auth do Supabase (auth.users, auth.uid()).

create table if not exists public.alerta_feedback (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  alerta_chave text not null,
  veredito text not null,
  observacao text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.auditoria (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  acao text not null,
  detalhe text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.automacao_execucoes (
  id uuid default gen_random_uuid() not null,
  automacao text not null,
  objetivo text,
  gatilho text,
  status text default 'sucesso'::text not null,
  detalhe text,
  registros integer,
  executado_em timestamp with time zone default now() not null
);

create table if not exists public.base_consumo_mp (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  data date not null,
  codigo_item text not null,
  materia_prima text not null,
  mp_norm text not null,
  kg_consumido numeric default 0 not null,
  custo_real_kg numeric,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.base_diarizado (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  data date not null,
  codigo_item text not null,
  kg numeric default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.base_estoque_brasil (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  data_ref date not null,
  codigo_item text not null,
  produzido_kg numeric default 0 not null,
  transito_kg numeric default 0 not null,
  ideal_kg numeric default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.base_estoque_unidade (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  snapshot_data date not null,
  local text not null,
  codigo_item text not null,
  data_producao date,
  data_validade date,
  peso_kg numeric default 0 not null,
  observacao text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.base_formulacao (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  mes text not null,
  codigo_item text not null,
  materia_prima text not null,
  mp_norm text not null,
  pct_padrao numeric not null,
  custo_kg numeric,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.base_realizado (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  data date not null,
  codigo_item text not null,
  kg numeric default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.base_sop (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  mes text not null,
  codigo_item text not null,
  planejado_kg numeric default 0 not null,
  real_kg numeric default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.configuracoes (
  user_id uuid default auth.uid() not null,
  chave text not null,
  valor text
);

create table if not exists public.convites (
  id uuid default gen_random_uuid() not null,
  codigo text not null,
  dono_id uuid not null,
  papel text default 'consulta'::text not null,
  rotulo text,
  expira_em timestamp with time zone default (now() + '7 days'::interval) not null,
  usado_por uuid,
  usado_em timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.fechamentos_mensais (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  mes text not null,
  status text not null,
  snapshot jsonb default '{}'::jsonb not null,
  autor_email text,
  motivo text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.lancamentos (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  painel integer not null,
  data date not null,
  turno text,
  classe text,
  meta numeric,
  realizado numeric,
  kg numeric,
  codigo_item text,
  nome_item text,
  tipo text,
  equipamento text,
  anomalia text,
  tipo_anomalia text,
  observacao text,
  data_validade date,
  extra jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  client_uuid uuid,
  excluido_em timestamp with time zone,
  justificativa text,
  paradas jsonb default '[]'::jsonb not null,
  categoria_parada text,
  tipo_parada text,
  perda_kg numeric
);

create table if not exists public.ocorrencias (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  codigo text,
  data date default CURRENT_DATE not null,
  setor text,
  classe text,
  descricao text not null,
  indicador text,
  impacto_kg numeric,
  gravidade text default 'media'::text not null,
  responsavel text,
  prazo date,
  causa text,
  acao_corretiva text,
  acao_preventiva text,
  status text default 'aberta'::text not null,
  evidencias text,
  origem text default 'manual'::text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.perfis (
  user_id uuid not null,
  nome text,
  papel text default 'pcp'::text not null,
  created_at timestamp with time zone default now() not null,
  email text,
  dono_id uuid,
  ativo boolean default true not null
);

create table if not exists public.skus (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  bd_linha text,
  grupo_resumido text,
  cod_item text not null,
  nome_item text not null,
  created_at timestamp with time zone default now() not null
);

-- Constraints (PK, FK, unique, check)

alter table public.alerta_feedback add constraint alerta_feedback_pkey PRIMARY KEY (id);
alter table public.alerta_feedback add constraint alerta_feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.alerta_feedback add constraint alerta_feedback_veredito_check CHECK ((veredito = ANY (ARRAY['util'::text, 'falso_positivo'::text, 'ignorado'::text])));
alter table public.auditoria add constraint auditoria_pkey PRIMARY KEY (id);
alter table public.auditoria add constraint auditoria_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.automacao_execucoes add constraint automacao_execucoes_pkey PRIMARY KEY (id);
alter table public.automacao_execucoes add constraint automacao_execucoes_status_check CHECK ((status = ANY (ARRAY['sucesso'::text, 'falha'::text, 'parcial'::text])));
alter table public.base_consumo_mp add constraint base_consumo_mp_custo_real_kg_check CHECK (((custo_real_kg IS NULL) OR (custo_real_kg >= (0)::numeric)));
alter table public.base_consumo_mp add constraint base_consumo_mp_kg_consumido_check CHECK ((kg_consumido >= (0)::numeric));
alter table public.base_consumo_mp add constraint base_consumo_mp_pkey PRIMARY KEY (id);
alter table public.base_consumo_mp add constraint base_consumo_mp_user_id_data_codigo_item_mp_norm_key UNIQUE (user_id, data, codigo_item, mp_norm);
alter table public.base_consumo_mp add constraint base_consumo_mp_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.base_diarizado add constraint base_diarizado_kg_check CHECK ((kg >= (0)::numeric));
alter table public.base_diarizado add constraint base_diarizado_pkey PRIMARY KEY (id);
alter table public.base_diarizado add constraint base_diarizado_user_id_data_codigo_item_key UNIQUE (user_id, data, codigo_item);
alter table public.base_diarizado add constraint base_diarizado_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.base_estoque_brasil add constraint base_estoque_brasil_ideal_kg_check CHECK ((ideal_kg >= (0)::numeric));
alter table public.base_estoque_brasil add constraint base_estoque_brasil_pkey PRIMARY KEY (id);
alter table public.base_estoque_brasil add constraint base_estoque_brasil_produzido_kg_check CHECK ((produzido_kg >= (0)::numeric));
alter table public.base_estoque_brasil add constraint base_estoque_brasil_transito_kg_check CHECK ((transito_kg >= (0)::numeric));
alter table public.base_estoque_brasil add constraint base_estoque_brasil_user_id_data_ref_codigo_item_key UNIQUE (user_id, data_ref, codigo_item);
alter table public.base_estoque_brasil add constraint base_estoque_brasil_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.base_estoque_unidade add constraint base_estoque_unidade_peso_kg_check CHECK ((peso_kg >= (0)::numeric));
alter table public.base_estoque_unidade add constraint base_estoque_unidade_pkey PRIMARY KEY (id);
alter table public.base_estoque_unidade add constraint base_estoque_unidade_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.base_estoque_unidade add constraint base_estoque_unidade_user_id_snapshot_data_local_codigo_ite_key UNIQUE (user_id, snapshot_data, local, codigo_item, data_producao, data_validade);
alter table public.base_formulacao add constraint base_formulacao_custo_kg_check CHECK (((custo_kg IS NULL) OR (custo_kg >= (0)::numeric)));
alter table public.base_formulacao add constraint base_formulacao_mes_check CHECK ((mes ~ '^\d{4}-\d{2}$'::text));
alter table public.base_formulacao add constraint base_formulacao_pct_padrao_check CHECK (((pct_padrao >= (0)::numeric) AND (pct_padrao <= (100)::numeric)));
alter table public.base_formulacao add constraint base_formulacao_pkey PRIMARY KEY (id);
alter table public.base_formulacao add constraint base_formulacao_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.base_formulacao add constraint base_formulacao_user_id_mes_codigo_item_mp_norm_key UNIQUE (user_id, mes, codigo_item, mp_norm);
alter table public.base_realizado add constraint base_realizado_kg_check CHECK ((kg >= (0)::numeric));
alter table public.base_realizado add constraint base_realizado_pkey PRIMARY KEY (id);
alter table public.base_realizado add constraint base_realizado_user_id_data_codigo_item_key UNIQUE (user_id, data, codigo_item);
alter table public.base_realizado add constraint base_realizado_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.base_sop add constraint base_sop_mes_check CHECK ((mes ~ '^\d{4}-\d{2}$'::text));
alter table public.base_sop add constraint base_sop_pkey PRIMARY KEY (id);
alter table public.base_sop add constraint base_sop_planejado_kg_check CHECK ((planejado_kg >= (0)::numeric));
alter table public.base_sop add constraint base_sop_real_kg_check CHECK ((real_kg >= (0)::numeric));
alter table public.base_sop add constraint base_sop_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.base_sop add constraint base_sop_user_id_mes_codigo_item_key UNIQUE (user_id, mes, codigo_item);
alter table public.configuracoes add constraint configuracoes_pkey PRIMARY KEY (user_id, chave);
alter table public.configuracoes add constraint configuracoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.convites add constraint convites_codigo_key UNIQUE (codigo);
alter table public.convites add constraint convites_dono_id_fkey FOREIGN KEY (dono_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.convites add constraint convites_papel_check CHECK ((papel = ANY (ARRAY['consulta'::text, 'pcp'::text, 'gestao'::text, 'lideranca'::text])));
alter table public.convites add constraint convites_pkey PRIMARY KEY (id);
alter table public.convites add constraint convites_usado_por_fkey FOREIGN KEY (usado_por) REFERENCES auth.users(id);
alter table public.fechamentos_mensais add constraint fechamentos_mensais_mes_check CHECK ((mes ~ '^\d{4}-\d{2}$'::text));
alter table public.fechamentos_mensais add constraint fechamentos_mensais_pkey PRIMARY KEY (id);
alter table public.fechamentos_mensais add constraint fechamentos_mensais_status_check CHECK ((status = ANY (ARRAY['fechado'::text, 'reaberto'::text])));
alter table public.fechamentos_mensais add constraint fechamentos_mensais_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.lancamentos add constraint lancamentos_painel_check CHECK (((painel >= 1) AND (painel <= 16)));
alter table public.lancamentos add constraint lancamentos_pkey PRIMARY KEY (id);
alter table public.lancamentos add constraint lancamentos_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.lancamentos add constraint lancamentos_valores_nao_negativos CHECK (((COALESCE(meta, (0)::numeric) >= (0)::numeric) AND (COALESCE(realizado, (0)::numeric) >= (0)::numeric) AND (COALESCE(kg, (0)::numeric) >= (0)::numeric)));
alter table public.ocorrencias add constraint ocorrencias_gravidade_check CHECK ((gravidade = ANY (ARRAY['baixa'::text, 'media'::text, 'alta'::text, 'critica'::text])));
alter table public.ocorrencias add constraint ocorrencias_pkey PRIMARY KEY (id);
alter table public.ocorrencias add constraint ocorrencias_status_check CHECK ((status = ANY (ARRAY['aberta'::text, 'em_analise'::text, 'em_execucao'::text, 'aguardando_validacao'::text, 'resolvida'::text, 'encerrada'::text])));
alter table public.ocorrencias add constraint ocorrencias_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.perfis add constraint perfis_dono_id_fkey FOREIGN KEY (dono_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.perfis add constraint perfis_papel_check CHECK ((papel = ANY (ARRAY['administrador'::text, 'pcp'::text, 'gestao'::text, 'producao'::text, 'lideranca'::text, 'consulta'::text])));
alter table public.perfis add constraint perfis_pkey PRIMARY KEY (user_id);
alter table public.perfis add constraint perfis_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.skus add constraint skus_pkey PRIMARY KEY (id);
alter table public.skus add constraint skus_user_id_cod_item_key UNIQUE (user_id, cod_item);
alter table public.skus add constraint skus_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Indices (os que nao sao constraint)

create index if not exists base_consumo_mp_user_data_idx ON public.base_consumo_mp USING btree (user_id, data);
create index if not exists base_diarizado_user_data_idx ON public.base_diarizado USING btree (user_id, data);
create index if not exists base_estoque_brasil_user_data_idx ON public.base_estoque_brasil USING btree (user_id, data_ref);
create index if not exists base_estoque_unidade_user_snap_idx ON public.base_estoque_unidade USING btree (user_id, snapshot_data);
create index if not exists base_estoque_unidade_validade_idx ON public.base_estoque_unidade USING btree (user_id, data_validade);
create index if not exists base_formulacao_user_mes_idx ON public.base_formulacao USING btree (user_id, mes);
create index if not exists base_realizado_user_data_idx ON public.base_realizado USING btree (user_id, data);
create index if not exists base_sop_user_mes_idx ON public.base_sop USING btree (user_id, mes);
create index if not exists fechamentos_mensais_user_mes_idx ON public.fechamentos_mensais USING btree (user_id, mes, created_at DESC);
create unique index if not exists lancamentos_client_uuid_uniq ON public.lancamentos USING btree (user_id, client_uuid) WHERE (client_uuid IS NOT NULL);
create index if not exists lancamentos_paradas_idx ON public.lancamentos USING gin (paradas);
create index if not exists lancamentos_user_classe_idx ON public.lancamentos USING btree (user_id, classe, data DESC) WHERE (excluido_em IS NULL);
create index if not exists lancamentos_user_data_idx ON public.lancamentos USING btree (user_id, data DESC);
create index if not exists lancamentos_user_painel_idx ON public.lancamentos USING btree (user_id, painel, data DESC);
create index if not exists ocorrencias_user_status_idx ON public.ocorrencias USING btree (user_id, status, prazo);

-- Funcoes

CREATE OR REPLACE FUNCTION public.fn_auditar_lancamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if tg_op = 'INSERT' then insert into public.auditoria (user_id, acao, detalhe) values (new.user_id, 'lancamento_criado', 'painel ' || new.painel || ' data ' || new.data || ' id ' || new.id); return new; elsif tg_op = 'UPDATE' then new.updated_at := now(); insert into public.auditoria (user_id, acao, detalhe) values (new.user_id, 'lancamento_editado', 'id ' || new.id || ' antes=' || row_to_json(old)::text || ' depois=' || row_to_json(new)::text); return new; elsif tg_op = 'DELETE' then insert into public.auditoria (user_id, acao, detalhe) values (old.user_id, 'lancamento_excluido', 'id ' || old.id || ' registro=' || row_to_json(old)::text); return old; end if; return null; end $function$;

CREATE OR REPLACE FUNCTION public.fn_consolidacao_diaria()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ declare n int; begin select count(*) into n from public.lancamentos where data = (now() at time zone 'America/Sao_Paulo')::date - 1 and excluido_em is null; insert into public.automacao_execucoes (automacao, objetivo, gatilho, status, detalhe, registros) values ('consolidacao_diaria', 'Consolidar indicadores do dia anterior e registrar saúde', 'pg_cron diário 05:00 America/Sao_Paulo', 'sucesso', 'Lançamentos do dia anterior conferidos', n); exception when others then insert into public.automacao_execucoes (automacao, objetivo, gatilho, status, detalhe) values ('consolidacao_diaria', 'Consolidar indicadores do dia anterior', 'pg_cron diário', 'falha', sqlerrm); end $function$;

CREATE OR REPLACE FUNCTION public.fn_pode_ler(dono uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select auth.uid() = dono or exists (select 1 from public.perfis p where p.user_id = auth.uid() and p.dono_id = dono and p.ativo); $function$;

CREATE OR REPLACE FUNCTION public.fn_resgatar_convite(p_codigo text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ declare c public.convites%rowtype; v_email text; begin if auth.uid() is null then return 'sem_login'; end if; select * into c from public.convites where upper(codigo) = upper(trim(p_codigo)) and usado_por is null and expira_em > now() for update; if not found then return 'convite_invalido_ou_expirado'; end if; select email into v_email from auth.users where id = auth.uid(); insert into public.perfis (user_id, email, papel, dono_id, ativo) values (auth.uid(), v_email, c.papel, c.dono_id, true) on conflict (user_id) do update set email = excluded.email, papel = excluded.papel, dono_id = excluded.dono_id, ativo = true; update public.convites set usado_por = auth.uid(), usado_em = now() where id = c.id; insert into public.auditoria (user_id, acao, detalhe) values (c.dono_id, 'usuario_vinculado', v_email || ' entrou como ' || c.papel || ' via convite'); return 'ok:' || c.papel; end $function$;

CREATE OR REPLACE FUNCTION public.fn_touch_ocorrencia()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$ begin new.updated_at := now(); return new; end $function$;

CREATE OR REPLACE FUNCTION public.fn_vincular_por_email(p_email text, p_papel text DEFAULT 'consulta'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ declare v_id uuid; begin if auth.uid() is null then return 'sem_login'; end if; if p_papel not in ('consulta','pcp','gestao','lideranca') then return 'papel_invalido'; end if; select id into v_id from auth.users where lower(email) = lower(trim(p_email)); if v_id is null then return 'usuario_nao_encontrado'; end if; if v_id = auth.uid() then return 'proprio_usuario'; end if; insert into public.perfis (user_id, email, papel, dono_id, ativo) values (v_id, lower(trim(p_email)), p_papel, auth.uid(), true) on conflict (user_id) do update set email = excluded.email, papel = excluded.papel, dono_id = excluded.dono_id, ativo = true; insert into public.auditoria (user_id, acao, detalhe) values (auth.uid(), 'usuario_vinculado', lower(trim(p_email)) || ' vinculado como ' || p_papel); return 'ok'; end $function$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
          RAISE;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

-- Triggers

CREATE TRIGGER trg_auditar_lancamento AFTER INSERT OR DELETE OR UPDATE ON public.lancamentos FOR EACH ROW EXECUTE FUNCTION fn_auditar_lancamento();
CREATE TRIGGER trg_touch_ocorrencia BEFORE UPDATE ON public.ocorrencias FOR EACH ROW EXECUTE FUNCTION fn_touch_ocorrencia();

-- RLS ligado em todas as tabelas

alter table public.alerta_feedback enable row level security;
alter table public.auditoria enable row level security;
alter table public.automacao_execucoes enable row level security;
alter table public.base_consumo_mp enable row level security;
alter table public.base_diarizado enable row level security;
alter table public.base_estoque_brasil enable row level security;
alter table public.base_estoque_unidade enable row level security;
alter table public.base_formulacao enable row level security;
alter table public.base_realizado enable row level security;
alter table public.base_sop enable row level security;
alter table public.configuracoes enable row level security;
alter table public.convites enable row level security;
alter table public.fechamentos_mensais enable row level security;
alter table public.lancamentos enable row level security;
alter table public.ocorrencias enable row level security;
alter table public.perfis enable row level security;
alter table public.skus enable row level security;

-- Politicas reais (todas permissive, papel public; quem filtra e a expressao)

create policy dono_alerta_feedback on public.alerta_feedback for all using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy dono_auditoria on public.auditoria for all using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy leitura_automacoes on public.automacao_execucoes for select using ((auth.uid() IS NOT NULL));
create policy apaga_base_consumo_mp on public.base_consumo_mp for delete using ((auth.uid() = user_id));
create policy atualiza_base_consumo_mp on public.base_consumo_mp for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_base_consumo_mp on public.base_consumo_mp for insert with check ((auth.uid() = user_id));
create policy leitura_base_consumo_mp on public.base_consumo_mp for select using (fn_pode_ler(user_id));
create policy apaga_base_diarizado on public.base_diarizado for delete using ((auth.uid() = user_id));
create policy atualiza_base_diarizado on public.base_diarizado for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_base_diarizado on public.base_diarizado for insert with check ((auth.uid() = user_id));
create policy leitura_base_diarizado on public.base_diarizado for select using (fn_pode_ler(user_id));
create policy apaga_base_estoque_brasil on public.base_estoque_brasil for delete using ((auth.uid() = user_id));
create policy atualiza_base_estoque_brasil on public.base_estoque_brasil for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_base_estoque_brasil on public.base_estoque_brasil for insert with check ((auth.uid() = user_id));
create policy leitura_base_estoque_brasil on public.base_estoque_brasil for select using (fn_pode_ler(user_id));
create policy apaga_base_estoque_unidade on public.base_estoque_unidade for delete using ((auth.uid() = user_id));
create policy atualiza_base_estoque_unidade on public.base_estoque_unidade for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_base_estoque_unidade on public.base_estoque_unidade for insert with check ((auth.uid() = user_id));
create policy leitura_base_estoque_unidade on public.base_estoque_unidade for select using (fn_pode_ler(user_id));
create policy apaga_base_formulacao on public.base_formulacao for delete using ((auth.uid() = user_id));
create policy atualiza_base_formulacao on public.base_formulacao for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_base_formulacao on public.base_formulacao for insert with check ((auth.uid() = user_id));
create policy leitura_base_formulacao on public.base_formulacao for select using (fn_pode_ler(user_id));
create policy apaga_base_realizado on public.base_realizado for delete using ((auth.uid() = user_id));
create policy atualiza_base_realizado on public.base_realizado for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_base_realizado on public.base_realizado for insert with check ((auth.uid() = user_id));
create policy leitura_base_realizado on public.base_realizado for select using (fn_pode_ler(user_id));
create policy apaga_base_sop on public.base_sop for delete using ((auth.uid() = user_id));
create policy atualiza_base_sop on public.base_sop for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_base_sop on public.base_sop for insert with check ((auth.uid() = user_id));
create policy leitura_base_sop on public.base_sop for select using (fn_pode_ler(user_id));
create policy apaga_configuracoes on public.configuracoes for delete using ((auth.uid() = user_id));
create policy atualiza_configuracoes on public.configuracoes for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_configuracoes on public.configuracoes for insert with check ((auth.uid() = user_id));
create policy leitura_configuracoes on public.configuracoes for select using (fn_pode_ler(user_id));
create policy dono_convites on public.convites for all using ((auth.uid() = dono_id)) with check ((auth.uid() = dono_id));
create policy apaga_fechamentos_mensais on public.fechamentos_mensais for delete using ((auth.uid() = user_id));
create policy atualiza_fechamentos_mensais on public.fechamentos_mensais for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_fechamentos_mensais on public.fechamentos_mensais for insert with check ((auth.uid() = user_id));
create policy leitura_fechamentos_mensais on public.fechamentos_mensais for select using (fn_pode_ler(user_id));
create policy apaga_lancamentos on public.lancamentos for delete using ((auth.uid() = user_id));
create policy atualiza_lancamentos on public.lancamentos for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_lancamentos on public.lancamentos for insert with check ((auth.uid() = user_id));
create policy leitura_lancamentos on public.lancamentos for select using (fn_pode_ler(user_id));
create policy apaga_ocorrencias on public.ocorrencias for delete using ((auth.uid() = user_id));
create policy atualiza_ocorrencias on public.ocorrencias for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_ocorrencias on public.ocorrencias for insert with check ((auth.uid() = user_id));
create policy leitura_ocorrencias on public.ocorrencias for select using (fn_pode_ler(user_id));
create policy admin_gerencia_vinculados on public.perfis for update using (((auth.uid() = dono_id) AND (user_id <> auth.uid()))) with check (((auth.uid() = dono_id) AND (user_id <> auth.uid())));
create policy leitura_perfil on public.perfis for select using (((auth.uid() = user_id) OR (auth.uid() = dono_id)));
create policy apaga_skus on public.skus for delete using ((auth.uid() = user_id));
create policy atualiza_skus on public.skus for update using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy escrita_skus on public.skus for insert with check ((auth.uid() = user_id));
create policy leitura_skus on public.skus for select using (fn_pode_ler(user_id));

-- Grants observados em 2026-12-31: anon, authenticated e service_role com
-- todos os privilegios nas tabelas; a barreira real e o RLS acima.
-- Endurecimento proposto (revogar anon) esta em migration separada nao aplicada.

grant all on public.alerta_feedback to anon, authenticated, service_role;
grant all on public.auditoria to anon, authenticated, service_role;
grant all on public.automacao_execucoes to anon, authenticated, service_role;
grant all on public.base_consumo_mp to anon, authenticated, service_role;
grant all on public.base_diarizado to anon, authenticated, service_role;
grant all on public.base_estoque_brasil to anon, authenticated, service_role;
grant all on public.base_estoque_unidade to anon, authenticated, service_role;
grant all on public.base_formulacao to anon, authenticated, service_role;
grant all on public.base_realizado to anon, authenticated, service_role;
grant all on public.base_sop to anon, authenticated, service_role;
grant all on public.configuracoes to anon, authenticated, service_role;
grant all on public.convites to anon, authenticated, service_role;
grant all on public.fechamentos_mensais to anon, authenticated, service_role;
grant all on public.lancamentos to anon, authenticated, service_role;
grant all on public.ocorrencias to anon, authenticated, service_role;
grant all on public.perfis to anon, authenticated, service_role;
grant all on public.skus to anon, authenticated, service_role;

-- Execute das funcoes observado: public/anon/authenticated/service_role.
-- Ver migration de endurecimento proposta, ainda nao aplicada.

