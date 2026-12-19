-- =====================================================================
-- RigHub — schema do pacote "Extras da Tropa"
-- Arquivo separado e 100% idempotente. Cole no SQL Editor do Supabase
-- e rode quantas vezes quiser. NÃO altera as 22 tabelas do schema.sql.
-- =====================================================================

create extension if not exists "pgcrypto";

-- =====================================================================
-- 1. STICKERS — figurinhas da tropa (imagens <= 100 KB em chat-media)
-- =====================================================================
create table if not exists public.stickers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  image_url text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_stickers_created_at on public.stickers (created_at desc);

alter table public.stickers enable row level security;

drop policy if exists "stickers_select" on public.stickers;
create policy "stickers_select" on public.stickers for select using (true);
drop policy if exists "stickers_insert" on public.stickers;
create policy "stickers_insert" on public.stickers for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "stickers_delete" on public.stickers;
create policy "stickers_delete" on public.stickers for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 2. SOUNDBOARD_CLIPS — áudios curtinhos (<= 100 KB em chat-media)
-- =====================================================================
create table if not exists public.soundboard_clips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  audio_url text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_soundboard_clips_created_at on public.soundboard_clips (created_at desc);

alter table public.soundboard_clips enable row level security;

drop policy if exists "soundboard_clips_select" on public.soundboard_clips;
create policy "soundboard_clips_select" on public.soundboard_clips for select using (true);
drop policy if exists "soundboard_clips_insert" on public.soundboard_clips;
create policy "soundboard_clips_insert" on public.soundboard_clips for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "soundboard_clips_delete" on public.soundboard_clips;
create policy "soundboard_clips_delete" on public.soundboard_clips for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 3. TOURNAMENTS — mini campeonatos (mata-mata ou pontos corridos)
-- =====================================================================
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  game text not null,
  format text not null check (format in ('mata-mata','pontos-corridos')),
  participants text[] not null default '{}',
  champion text,
  created_at timestamptz not null default now()
);
create index if not exists idx_tournaments_created_at on public.tournaments (created_at desc);

alter table public.tournaments enable row level security;

drop policy if exists "tournaments_select" on public.tournaments;
create policy "tournaments_select" on public.tournaments for select using (true);
drop policy if exists "tournaments_insert" on public.tournaments;
create policy "tournaments_insert" on public.tournaments for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "tournaments_update" on public.tournaments;
create policy "tournaments_update" on public.tournaments for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "tournaments_delete" on public.tournaments;
create policy "tournaments_delete" on public.tournaments for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 4. TOURNAMENT_MATCHES — partidas (só o dono do torneio escreve)
-- =====================================================================
create table if not exists public.tournament_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round integer not null,
  position integer not null,
  player_a text,
  player_b text,
  score_a integer,
  score_b integer,
  winner text,
  created_at timestamptz not null default now()
);
create index if not exists idx_tournament_matches_tournament on public.tournament_matches (tournament_id, round, position);

alter table public.tournament_matches enable row level security;

drop policy if exists "tournament_matches_select" on public.tournament_matches;
create policy "tournament_matches_select" on public.tournament_matches for select using (true);
drop policy if exists "tournament_matches_insert" on public.tournament_matches;
create policy "tournament_matches_insert" on public.tournament_matches for insert to authenticated
  with check (exists (select 1 from public.tournaments t where t.id = tournament_id and t.user_id = auth.uid()));
drop policy if exists "tournament_matches_update" on public.tournament_matches;
create policy "tournament_matches_update" on public.tournament_matches for update to authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and t.user_id = auth.uid()))
  with check (exists (select 1 from public.tournaments t where t.id = tournament_id and t.user_id = auth.uid()));
drop policy if exists "tournament_matches_delete" on public.tournament_matches;
create policy "tournament_matches_delete" on public.tournament_matches for delete to authenticated
  using (exists (select 1 from public.tournaments t where t.id = tournament_id and t.user_id = auth.uid()));

-- =====================================================================
-- 5. BETS — bolão da resenha (RigCoins fictícios)
-- =====================================================================
create table if not exists public.bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  question text not null,
  options text[] not null default '{}',
  winning_option integer,
  created_at timestamptz not null default now()
);
create index if not exists idx_bets_created_at on public.bets (created_at desc);

alter table public.bets enable row level security;

drop policy if exists "bets_select" on public.bets;
create policy "bets_select" on public.bets for select using (true);
drop policy if exists "bets_insert" on public.bets;
create policy "bets_insert" on public.bets for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "bets_update" on public.bets;
create policy "bets_update" on public.bets for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "bets_delete" on public.bets;
create policy "bets_delete" on public.bets for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 6. BET_ENTRIES — apostas (uma por usuário por bolão)
-- =====================================================================
create table if not exists public.bet_entries (
  id uuid primary key default gen_random_uuid(),
  bet_id uuid not null references public.bets(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_index integer not null,
  amount numeric not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (bet_id, user_id)
);
create index if not exists idx_bet_entries_bet on public.bet_entries (bet_id);

alter table public.bet_entries enable row level security;

drop policy if exists "bet_entries_select" on public.bet_entries;
create policy "bet_entries_select" on public.bet_entries for select using (true);
drop policy if exists "bet_entries_insert" on public.bet_entries;
create policy "bet_entries_insert" on public.bet_entries for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "bet_entries_delete" on public.bet_entries;
create policy "bet_entries_delete" on public.bet_entries for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 7. BINGO_TILES — bingo semanal (grade 4x4 por semana ISO)
--    Editável/clicável por qualquer autenticado da tropa.
-- =====================================================================
create table if not exists public.bingo_tiles (
  id uuid primary key default gen_random_uuid(),
  week_key text not null,
  position integer not null,
  phrase text not null,
  checked_by text[] not null default '{}',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (week_key, position)
);
create index if not exists idx_bingo_tiles_week on public.bingo_tiles (week_key);

alter table public.bingo_tiles enable row level security;

drop policy if exists "bingo_tiles_select" on public.bingo_tiles;
create policy "bingo_tiles_select" on public.bingo_tiles for select using (true);
drop policy if exists "bingo_tiles_insert" on public.bingo_tiles;
create policy "bingo_tiles_insert" on public.bingo_tiles for insert to authenticated with check (true);
drop policy if exists "bingo_tiles_update" on public.bingo_tiles;
create policy "bingo_tiles_update" on public.bingo_tiles for update to authenticated using (true) with check (true);

-- =====================================================================
-- 8. GAME_SERVERS — central de servidores & mundos
-- =====================================================================
create table if not exists public.game_servers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  game text not null,
  address text not null,
  version text,
  modpack text,
  status text not null default 'online' check (status in ('online','manutencao','mod_novo')),
  last_backup date,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists idx_game_servers_created_at on public.game_servers (created_at desc);

alter table public.game_servers enable row level security;

drop policy if exists "game_servers_select" on public.game_servers;
create policy "game_servers_select" on public.game_servers for select using (true);
drop policy if exists "game_servers_insert" on public.game_servers;
create policy "game_servers_insert" on public.game_servers for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "game_servers_update" on public.game_servers;
create policy "game_servers_update" on public.game_servers for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "game_servers_delete" on public.game_servers;
create policy "game_servers_delete" on public.game_servers for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 9. BUY_POLLS — votação "Vale a Pena?"
-- =====================================================================
create table if not exists public.buy_polls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  price numeric,
  store text,
  url text,
  image_url text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_buy_polls_created_at on public.buy_polls (created_at desc);

alter table public.buy_polls enable row level security;

drop policy if exists "buy_polls_select" on public.buy_polls;
create policy "buy_polls_select" on public.buy_polls for select using (true);
drop policy if exists "buy_polls_insert" on public.buy_polls;
create policy "buy_polls_insert" on public.buy_polls for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "buy_polls_update" on public.buy_polls;
create policy "buy_polls_update" on public.buy_polls for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "buy_polls_delete" on public.buy_polls;
create policy "buy_polls_delete" on public.buy_polls for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 10. BUY_POLL_VOTES — votos + comentário curto (um por pessoa)
-- =====================================================================
create table if not exists public.buy_poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.buy_polls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  verdict text not null check (verdict in ('compra_ontem','espera_promo','furada')),
  comment text,
  created_at timestamptz not null default now(),
  unique (poll_id, user_id)
);
create index if not exists idx_buy_poll_votes_poll on public.buy_poll_votes (poll_id);

alter table public.buy_poll_votes enable row level security;

drop policy if exists "buy_poll_votes_select" on public.buy_poll_votes;
create policy "buy_poll_votes_select" on public.buy_poll_votes for select using (true);
drop policy if exists "buy_poll_votes_insert" on public.buy_poll_votes;
create policy "buy_poll_votes_insert" on public.buy_poll_votes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "buy_poll_votes_update" on public.buy_poll_votes;
create policy "buy_poll_votes_update" on public.buy_poll_votes for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "buy_poll_votes_delete" on public.buy_poll_votes;
create policy "buy_poll_votes_delete" on public.buy_poll_votes for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 11. GROUP_SPLITS — rachar / compra coletiva
-- =====================================================================
create table if not exists public.group_splits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  kind text not null check (kind in ('frete_gratis','assinatura_host','outro')),
  target_amount numeric not null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists idx_group_splits_created_at on public.group_splits (created_at desc);

alter table public.group_splits enable row level security;

drop policy if exists "group_splits_select" on public.group_splits;
create policy "group_splits_select" on public.group_splits for select using (true);
drop policy if exists "group_splits_insert" on public.group_splits;
create policy "group_splits_insert" on public.group_splits for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "group_splits_update" on public.group_splits;
create policy "group_splits_update" on public.group_splits for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "group_splits_delete" on public.group_splits;
create policy "group_splits_delete" on public.group_splits for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 12. GROUP_SPLIT_MEMBERS — partes de cada um + Pix feito
-- =====================================================================
create table if not exists public.group_split_members (
  id uuid primary key default gen_random_uuid(),
  split_id uuid not null references public.group_splits(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  item text,
  amount numeric not null,
  paid boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_group_split_members_split on public.group_split_members (split_id);

alter table public.group_split_members enable row level security;

drop policy if exists "group_split_members_select" on public.group_split_members;
create policy "group_split_members_select" on public.group_split_members for select using (true);
drop policy if exists "group_split_members_insert" on public.group_split_members;
create policy "group_split_members_insert" on public.group_split_members for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "group_split_members_update" on public.group_split_members;
create policy "group_split_members_update" on public.group_split_members for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "group_split_members_delete" on public.group_split_members;
create policy "group_split_members_delete" on public.group_split_members for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 13. MAINTENANCE_LOGS — diário de temperaturas & manutenção
-- =====================================================================
create table if not exists public.maintenance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  setup_id uuid references public.setups(id) on delete set null,
  kind text not null check (kind in ('limpeza','pasta_termica','formatacao','upgrade','outro')),
  cpu_idle numeric,
  cpu_load numeric,
  gpu_idle numeric,
  gpu_load numeric,
  note text,
  logged_at date not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_maintenance_logs_user on public.maintenance_logs (user_id, logged_at desc);

alter table public.maintenance_logs enable row level security;

drop policy if exists "maintenance_logs_select" on public.maintenance_logs;
create policy "maintenance_logs_select" on public.maintenance_logs for select using (true);
drop policy if exists "maintenance_logs_insert" on public.maintenance_logs;
create policy "maintenance_logs_insert" on public.maintenance_logs for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "maintenance_logs_update" on public.maintenance_logs;
create policy "maintenance_logs_update" on public.maintenance_logs for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "maintenance_logs_delete" on public.maintenance_logs;
create policy "maintenance_logs_delete" on public.maintenance_logs for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 14. PC_CHECKLISTS — checklist "Formatei / PC Novo" (privado por usuário)
-- =====================================================================
create table if not exists public.pc_checklists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  done_items text[] not null default '{}',
  updated_at timestamptz not null default now(),
  unique (user_id)
);

alter table public.pc_checklists enable row level security;

drop policy if exists "pc_checklists_select" on public.pc_checklists;
create policy "pc_checklists_select" on public.pc_checklists for select to authenticated using (auth.uid() = user_id);
drop policy if exists "pc_checklists_insert" on public.pc_checklists;
create policy "pc_checklists_insert" on public.pc_checklists for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "pc_checklists_update" on public.pc_checklists;
create policy "pc_checklists_update" on public.pc_checklists for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "pc_checklists_delete" on public.pc_checklists;
create policy "pc_checklists_delete" on public.pc_checklists for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 15. REALTIME — ativa as tabelas novas de forma idempotente
--     (o bucket público `chat-media` e suas policies já existem no schema.sql)
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'stickers','soundboard_clips','tournaments','tournament_matches','bets','bet_entries',
    'bingo_tiles','game_servers','buy_polls','buy_poll_votes','group_splits','group_split_members'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- =====================================================================
-- Fim do schema Extras da Tropa.
-- =====================================================================
