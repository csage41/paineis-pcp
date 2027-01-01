-- =====================================================================
-- PROPOSTA — NAO APLICADA. Nao executar sem aprovacao do Celson.
-- Escritorio PCP 2027-01-01, item 3 (churn da diarizacao).
--
-- Hoje o snapshot da diarizacao vive so no aparelho (localStorage,
-- chave pcp_diarizacao_snapshot): funciona para o admin no aparelho
-- dele, mas nao e compartilhado com a consulta nem sobrevive a troca
-- de aparelho. Esta proposta persiste o snapshot no banco, de forma
-- ADITIVA (tabela nova, nada alterado nas tabelas existentes), para o
-- churn ser o mesmo em qualquer aparelho e visivel a consulta.
--
-- Desenho:
--   * 1 linha por snapshot (cabecalho) + itens em jsonb agregado
--     [{data, codigo_item, kg}], igual ao formato local atual;
--   * hash FNV-1a de conferencia do conteudo (mesmo algoritmo do app);
--   * origem: 'manual' | 'importacao_master';
--   * retencao: manter todos (snapshot e historico, nao se apaga);
--     se crescer, arquivar por ano em decisao separada.
--
-- RLS no padrao confirmado no banco: SELECT via fn_pode_ler(user_id)
-- (admin + consulta vinculada), escrita so do dono, anon sem nada.
-- Antes de aplicar: conferir fn_pode_ler vigente e rodar o gate.
-- =====================================================================

create table if not exists public.diarizacao_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  registrado_em timestamp with time zone not null default now(),
  autor_email text,
  origem text not null default 'manual'
    check (origem in ('manual', 'importacao_master')),
  itens jsonb not null default '[]'::jsonb,
  total_kg numeric not null default 0,
  hash text,
  created_at timestamp with time zone not null default now()
);

create index if not exists diarizacao_snapshots_user_idx
  on public.diarizacao_snapshots (user_id, registrado_em desc);

alter table public.diarizacao_snapshots enable row level security;

-- Leitura: dono e consulta vinculada (mesma funcao das demais tabelas).
create policy diarizacao_snapshots_select
  on public.diarizacao_snapshots
  for select to authenticated
  using (fn_pode_ler(user_id));

-- Escrita: somente o dono (admin). Sem update/delete: historico imutavel.
create policy diarizacao_snapshots_insert
  on public.diarizacao_snapshots
  for insert to authenticated
  with check (user_id = auth.uid());

revoke all on public.diarizacao_snapshots from anon;
grant select, insert on public.diarizacao_snapshots to authenticated;
