-- Futebol de Terça (10/12/2026). Tabelas FECHADAS: RLS ligado, sem policy, sem permissão pra anon/authenticated.
-- Só o Worker `futebol` (service_role) lê e grava. Desfazer: 0001_futebol_desfazer.sql
begin;
create table public.fut_jogadores (
  id text primary key default gen_random_uuid()::text,
  nome text not null check (char_length(nome) between 2 and 40),
  apelido text check (char_length(apelido) <= 14),
  telefone text,
  tipo text not null default 'avulso' check (tipo in ('mensalista','avulso')),
  posicoes text[] not null default '{}',
  nivel numeric(3,1) not null default 5 check (nivel between 0 and 10),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create table public.fut_partidas (
  id bigint generated always as identity primary key,
  data date not null unique,
  hora text not null default '21h',
  status text not null default 'aberta' check (status in ('aberta','cancelada')),
  time_preto text[] not null default '{}',
  time_vermelho text[] not null default '{}',
  placar_preto int check (placar_preto between 0 and 99),
  placar_vermelho int check (placar_vermelho between 0 and 99),
  criado_em timestamptz not null default now()
);
create table public.fut_presencas (
  partida_id bigint not null references public.fut_partidas(id) on delete cascade,
  jogador_id text not null references public.fut_jogadores(id) on delete cascade,
  status text not null check (status in ('vou','nao')),
  forcar boolean not null default false,
  respondido_em timestamptz not null default now(),
  primary key (partida_id, jogador_id)
);
create table public.fut_notas (
  partida_id bigint not null references public.fut_partidas(id) on delete cascade,
  avaliador_id text not null references public.fut_jogadores(id) on delete cascade,
  avaliado_id text not null references public.fut_jogadores(id) on delete cascade,
  nota int not null check (nota between 0 and 10),
  criado_em timestamptz not null default now(),
  primary key (partida_id, avaliador_id, avaliado_id),
  check (avaliador_id <> avaliado_id)
);
alter table public.fut_jogadores enable row level security;
alter table public.fut_partidas  enable row level security;
alter table public.fut_presencas enable row level security;
alter table public.fut_notas     enable row level security;
revoke all on public.fut_jogadores, public.fut_partidas, public.fut_presencas, public.fut_notas from anon, authenticated, public;
grant all on public.fut_jogadores, public.fut_partidas, public.fut_presencas, public.fut_notas to service_role;
notify pgrst, 'reload schema';
commit;
