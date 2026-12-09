-- NeuroLegenda: esquema inicial.
-- Rode este arquivo inteiro no SQL Editor do Supabase (ou com a CLI do Supabase).

create table if not exists public.legendas (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  neuro text not null check (neuro in ('pablo', 'bartolomeu')),
  formato text not null check (formato in ('foto', 'video')),
  tamanho text null check (tamanho in ('curto', 'medio', 'longo')),
  contexto text null,
  imagem_hash text null,
  versao int not null default 1,
  legenda_pai_id bigint null references public.legendas (id),
  tipo_ajuste text null,
  texto text not null,
  hashtags jsonb not null default '[]'::jsonb,
  alertas jsonb not null default '[]'::jsonb,
  analise_resumo text not null default '',
  detalhe_usado text not null default '',
  aprovada boolean not null default false,
  favorita boolean not null default false,
  substituida boolean not null default false
);

create index if not exists legendas_neuro_criado_em_idx on public.legendas (neuro, criado_em desc);
create index if not exists legendas_favorita_idx on public.legendas (favorita);

create table if not exists public.estilos_aprovados (
  id bigint generated always as identity primary key,
  neuro text not null check (neuro in ('pablo', 'bartolomeu')),
  formato text not null check (formato in ('foto', 'video')),
  texto text not null,
  criado_em timestamptz not null default now()
);

create index if not exists estilos_aprovados_neuro_formato_idx
  on public.estilos_aprovados (neuro, formato, criado_em desc);

-- Limite de requisições por minuto (por sessão).
create table if not exists public.requisicoes (
  id bigint generated always as identity primary key,
  sessao_id text not null,
  criado_em timestamptz not null default now()
);

create index if not exists requisicoes_sessao_criado_em_idx on public.requisicoes (sessao_id, criado_em);

-- RLS ligado e SEM políticas: a chave anônima não lê nada.
-- O servidor usa a service role key, que ignora o RLS.
alter table public.legendas enable row level security;
alter table public.estilos_aprovados enable row level security;
alter table public.requisicoes enable row level security;

-- Bucket privado para imagens (usado só se IMAGENS_SALVAS=true).
insert into storage.buckets (id, name, public) values ('imagens', 'imagens', false) on conflict do nothing;
