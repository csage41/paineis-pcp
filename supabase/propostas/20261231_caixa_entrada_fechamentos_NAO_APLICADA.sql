-- =====================================================================
-- PROPOSTA — NAO APLICADA. Nao executar sem aprovacao do Junior.
-- Caixa de entrada de fechamentos do hub de WhatsApp (captura-agnostica).
-- Arquitetura: docs/hub-fechamentos-whatsapp.md
--
-- O que falta decidir antes de aplicar:
--   1. Rota de captura (pendente de decisao e, se for hub como aparelho
--      vinculado ao numero do Junior no PC de casa, de aceitacao explicita
--      do risco de banimento) e endpoint/autenticacao da ingestao.
--      Recomendado: Edge Function com segredo por ponto de captura (hash
--      no servidor, rate limit, escopo so de inserir nesta tabela como o
--      dono). Alternativa: sessao do usuario no hub. service_role fora do
--      servidor esta proibido em qualquer cenario, e escrita anonima tambem.
--   2. Nome exato do grupo e formato real de postagem (parser).
--   3. Se `payload` interpretado precisa de colunas proprias alem do jsonb
--      quando o formato real for conhecido.
--
-- Padrao de RLS igual ao confirmado no banco em 2026-12-31:
--   SELECT via fn_pode_ler(user_id); escrita so do dono; anon sem nada;
--   authenticated so DML.
-- =====================================================================

create table if not exists public.fechamentos_entrada (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  grupo text not null,
  autor text not null,
  texto_original text not null,
  mensagem_em timestamp with time zone not null,
  recebido_em timestamp with time zone not null default now(),
  hash text not null,
  status text not null default 'pendente'
    check (status in ('pendente', 'interpretado', 'lancado', 'rejeitado', 'duplicado')),
  payload jsonb,
  erro text,
  lancamento_id uuid references public.lancamentos (id) on delete set null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint fechamentos_entrada_hash_unico unique (user_id, hash),
  constraint fechamentos_entrada_texto_tamanho
    check (char_length(texto_original) between 1 and 8000)
);

comment on table public.fechamentos_entrada is
  'Caixa de entrada (staging) dos fechamentos capturados pelo hub de WhatsApp. Nada vira lancamento sem interpretacao e validacao.';

create index if not exists fechamentos_entrada_status_idx
  on public.fechamentos_entrada (user_id, status, recebido_em desc);

create index if not exists fechamentos_entrada_mensagem_idx
  on public.fechamentos_entrada (user_id, mensagem_em desc);

alter table public.fechamentos_entrada enable row level security;

drop policy if exists leitura_fechamentos_entrada on public.fechamentos_entrada;
create policy leitura_fechamentos_entrada
  on public.fechamentos_entrada
  for select
  using (public.fn_pode_ler(user_id));

drop policy if exists escrita_fechamentos_entrada on public.fechamentos_entrada;
create policy escrita_fechamentos_entrada
  on public.fechamentos_entrada
  for insert
  with check (auth.uid() = user_id);

drop policy if exists atualiza_fechamentos_entrada on public.fechamentos_entrada;
create policy atualiza_fechamentos_entrada
  on public.fechamentos_entrada
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists apaga_fechamentos_entrada on public.fechamentos_entrada;
create policy apaga_fechamentos_entrada
  on public.fechamentos_entrada
  for delete
  using (auth.uid() = user_id);

revoke all on public.fechamentos_entrada from public, anon;
grant select, insert, update, delete on public.fechamentos_entrada to authenticated;
