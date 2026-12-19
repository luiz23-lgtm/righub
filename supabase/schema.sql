-- =====================================================================
-- RigHub — schema completo e idempotente
-- Cole no SQL Editor do Supabase e rode. Pode rodar quantas vezes quiser.
-- =====================================================================

-- Extensões necessárias
create extension if not exists "pgcrypto";

-- =====================================================================
-- 1. PROFILES
-- =====================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nick text unique not null,
  avatar_url text,
  status_tag text,
  archetype text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 2. SETUPS  (apenas id/user_id/title/cpu são NOT NULL)
-- =====================================================================
create table if not exists public.setups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  photo_url text,
  badge_team text,
  category text not null default 'igpu' check (category in ('igpu','gpu','notebook')),
  cpu text not null,
  gpu text,
  motherboard text,
  ram_gb numeric,
  ram_info text,
  storage_info text,
  psu text,
  cooler text,
  case_name text,
  monitor_name text,
  monitor_hz integer,
  total_cost numeric,
  chair_preset text,
  peripherals jsonb,
  best_buy text,
  worst_buy text,
  playing_now text,
  last_cleaning_date date,
  game_overrides jsonb,
  has_rgb boolean not null default false,
  has_dual_boot boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Garante a coluna mesmo em bancos criados antes da seção Jogos.
alter table public.setups add column if not exists playing_now text;

create index if not exists setups_user_id_idx on public.setups(user_id);
create index if not exists setups_category_idx on public.setups(category);

-- =====================================================================
-- 3. UPGRADES
-- =====================================================================
create table if not exists public.upgrades (
  id uuid primary key default gen_random_uuid(),
  setup_id uuid not null references public.setups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  part_category text not null,
  old_part text,
  new_part text not null,
  price_paid numeric,
  photo_before_url text,
  photo_after_url text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists upgrades_setup_id_idx on public.upgrades(setup_id);

-- =====================================================================
-- 4. WISHLIST
-- =====================================================================
create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  setup_id uuid not null references public.setups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  target_price numeric,
  category text,
  store_url text,
  purchased boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists wishlist_setup_id_idx on public.wishlist_items(setup_id);

-- =====================================================================
-- 5. PRICE LOGS
-- =====================================================================
create table if not exists public.price_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  part_name text not null,
  normalized_key text not null,
  store text not null,
  price numeric not null,
  url text,
  created_at timestamptz not null default now()
);
create index if not exists price_logs_key_idx on public.price_logs(normalized_key);

-- =====================================================================
-- 6. BOARD POSTS
-- =====================================================================
create table if not exists public.board_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('dream','idea','poll','quote','news_debate')),
  title text not null,
  content text,
  metadata jsonb,
  created_at timestamptz not null default now()
);
create index if not exists board_posts_type_idx on public.board_posts(type);

-- =====================================================================
-- 7. BOARD INTERACTIONS
-- =====================================================================
create table if not exists public.board_interactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.board_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  interaction_type text not null check (interaction_type in ('join_idea','poll_vote')),
  choice text,
  created_at timestamptz not null default now(),
  unique (post_id, user_id, interaction_type)
);

-- =====================================================================
-- 8. MONTHLY VOTES
-- =====================================================================
create table if not exists public.monthly_votes (
  id uuid primary key default gen_random_uuid(),
  voter_id uuid not null references public.profiles(id) on delete cascade,
  setup_id uuid not null references public.setups(id) on delete cascade,
  month_key text not null,
  created_at timestamptz not null default now(),
  unique (voter_id, month_key)
);

-- =====================================================================
-- 9. REACTIONS
-- =====================================================================
create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('news','setup','post')),
  target_id text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (target_type, target_id, user_id, emoji)
);

-- =====================================================================
-- 10. ACTIVITIES
-- =====================================================================
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  action_type text not null,
  summary text not null,
  ref_id text,
  created_at timestamptz not null default now()
);
create index if not exists activities_created_at_idx on public.activities(created_at desc);

-- =====================================================================
-- 11. GAMES
-- =====================================================================
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  status text not null check (status in ('want','playing','recent','finished','dropped')),
  platform text,
  genre text,
  cover_url text,
  price numeric,
  is_coop boolean not null default false,
  rating integer check (rating is null or (rating >= 1 and rating <= 5)),
  comment text,
  played_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists games_status_idx on public.games(status);
create index if not exists games_user_id_idx on public.games(user_id);

-- =====================================================================
-- 12. GAME INTERESTS ("Eu topo")
-- =====================================================================
create table if not exists public.game_interests (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (game_id, user_id)
);
create index if not exists game_interests_game_id_idx on public.game_interests(game_id);

-- =====================================================================
-- 13. RLS — habilita em todas as tabelas e aplica políticas idempotentes
-- =====================================================================
alter table public.profiles         enable row level security;
alter table public.setups           enable row level security;
alter table public.upgrades         enable row level security;
alter table public.wishlist_items   enable row level security;
alter table public.price_logs       enable row level security;
alter table public.board_posts      enable row level security;
alter table public.board_interactions enable row level security;
alter table public.monthly_votes    enable row level security;
alter table public.reactions        enable row level security;
alter table public.activities       enable row level security;
alter table public.games            enable row level security;
alter table public.game_interests   enable row level security;

-- ---------- PROFILES ----------
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select using (true);
drop policy if exists "profiles_insert" on public.profiles;
create policy "profiles_insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- ---------- SETUPS ----------
drop policy if exists "setups_select" on public.setups;
create policy "setups_select" on public.setups for select using (true);
drop policy if exists "setups_insert" on public.setups;
create policy "setups_insert" on public.setups for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "setups_update" on public.setups;
create policy "setups_update" on public.setups for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "setups_delete" on public.setups;
create policy "setups_delete" on public.setups for delete to authenticated using (auth.uid() = user_id);

-- ---------- UPGRADES ----------
drop policy if exists "upgrades_select" on public.upgrades;
create policy "upgrades_select" on public.upgrades for select using (true);
drop policy if exists "upgrades_insert" on public.upgrades;
create policy "upgrades_insert" on public.upgrades for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "upgrades_update" on public.upgrades;
create policy "upgrades_update" on public.upgrades for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "upgrades_delete" on public.upgrades;
create policy "upgrades_delete" on public.upgrades for delete to authenticated using (auth.uid() = user_id);

-- ---------- WISHLIST ----------
drop policy if exists "wishlist_select" on public.wishlist_items;
create policy "wishlist_select" on public.wishlist_items for select using (true);
drop policy if exists "wishlist_insert" on public.wishlist_items;
create policy "wishlist_insert" on public.wishlist_items for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "wishlist_update" on public.wishlist_items;
create policy "wishlist_update" on public.wishlist_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "wishlist_delete" on public.wishlist_items;
create policy "wishlist_delete" on public.wishlist_items for delete to authenticated using (auth.uid() = user_id);

-- ---------- PRICE LOGS ----------
drop policy if exists "price_logs_select" on public.price_logs;
create policy "price_logs_select" on public.price_logs for select using (true);
drop policy if exists "price_logs_insert" on public.price_logs;
create policy "price_logs_insert" on public.price_logs for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "price_logs_delete" on public.price_logs;
create policy "price_logs_delete" on public.price_logs for delete to authenticated using (auth.uid() = user_id);

-- ---------- BOARD POSTS ----------
drop policy if exists "board_posts_select" on public.board_posts;
create policy "board_posts_select" on public.board_posts for select using (true);
drop policy if exists "board_posts_insert" on public.board_posts;
create policy "board_posts_insert" on public.board_posts for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "board_posts_update" on public.board_posts;
create policy "board_posts_update" on public.board_posts for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "board_posts_delete" on public.board_posts;
create policy "board_posts_delete" on public.board_posts for delete to authenticated using (auth.uid() = user_id);

-- ---------- BOARD INTERACTIONS ----------
drop policy if exists "board_interactions_select" on public.board_interactions;
create policy "board_interactions_select" on public.board_interactions for select using (true);
drop policy if exists "board_interactions_insert" on public.board_interactions;
create policy "board_interactions_insert" on public.board_interactions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "board_interactions_update" on public.board_interactions;
create policy "board_interactions_update" on public.board_interactions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "board_interactions_delete" on public.board_interactions;
create policy "board_interactions_delete" on public.board_interactions for delete to authenticated using (auth.uid() = user_id);

-- ---------- MONTHLY VOTES ----------
drop policy if exists "monthly_votes_select" on public.monthly_votes;
create policy "monthly_votes_select" on public.monthly_votes for select using (true);
drop policy if exists "monthly_votes_insert" on public.monthly_votes;
create policy "monthly_votes_insert" on public.monthly_votes for insert to authenticated with check (auth.uid() = voter_id);
drop policy if exists "monthly_votes_update" on public.monthly_votes;
create policy "monthly_votes_update" on public.monthly_votes for update to authenticated using (auth.uid() = voter_id) with check (auth.uid() = voter_id);
drop policy if exists "monthly_votes_delete" on public.monthly_votes;
create policy "monthly_votes_delete" on public.monthly_votes for delete to authenticated using (auth.uid() = voter_id);

-- ---------- REACTIONS ----------
drop policy if exists "reactions_select" on public.reactions;
create policy "reactions_select" on public.reactions for select using (true);
drop policy if exists "reactions_insert" on public.reactions;
create policy "reactions_insert" on public.reactions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "reactions_delete" on public.reactions;
create policy "reactions_delete" on public.reactions for delete to authenticated using (auth.uid() = user_id);

-- ---------- ACTIVITIES ----------
drop policy if exists "activities_select" on public.activities;
create policy "activities_select" on public.activities for select using (true);
drop policy if exists "activities_insert" on public.activities;
create policy "activities_insert" on public.activities for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "activities_delete" on public.activities;
create policy "activities_delete" on public.activities for delete to authenticated using (auth.uid() = user_id);

-- ---------- GAMES ----------
drop policy if exists "games_select" on public.games;
create policy "games_select" on public.games for select using (true);
drop policy if exists "games_insert" on public.games;
create policy "games_insert" on public.games for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "games_update" on public.games;
create policy "games_update" on public.games for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "games_delete" on public.games;
create policy "games_delete" on public.games for delete to authenticated using (auth.uid() = user_id);

-- ---------- GAME INTERESTS ----------
drop policy if exists "game_interests_select" on public.game_interests;
create policy "game_interests_select" on public.game_interests for select using (true);
drop policy if exists "game_interests_insert" on public.game_interests;
create policy "game_interests_insert" on public.game_interests for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "game_interests_delete" on public.game_interests;
create policy "game_interests_delete" on public.game_interests for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 14. STORAGE — bucket público "setup-photos"
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('setup-photos', 'setup-photos', true)
on conflict (id) do nothing;

drop policy if exists "setup_photos_public_read" on storage.objects;
create policy "setup_photos_public_read" on storage.objects
  for select using (bucket_id = 'setup-photos');

drop policy if exists "setup_photos_auth_insert" on storage.objects;
create policy "setup_photos_auth_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'setup-photos');

drop policy if exists "setup_photos_owner_update" on storage.objects;
create policy "setup_photos_owner_update" on storage.objects
  for update to authenticated using (bucket_id = 'setup-photos' and owner = auth.uid());

drop policy if exists "setup_photos_owner_delete" on storage.objects;
create policy "setup_photos_owner_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'setup-photos' and owner = auth.uid());

-- =====================================================================
-- 15. Trigger: manter updated_at dos setups atualizado
-- =====================================================================
create or replace function public.touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists setups_touch_updated_at on public.setups;
create trigger setups_touch_updated_at
  before update on public.setups
  for each row execute function public.touch_updated_at();

-- =====================================================================
-- 16. NEWS — notícias reais (preenchidas pelo GitHub Action com service role)
--     Retenção automática de 3 dias feita pelo próprio script de coleta.
-- =====================================================================
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  url text unique not null,
  title text not null,
  summary text,
  source text not null,
  image_url text,
  tags text[] not null default '{}',
  published_at timestamptz not null,
  fetched_at timestamptz not null default now()
);

create index if not exists idx_news_published_at on public.news (published_at desc);

alter table public.news enable row level security;

-- Leitura pública (visitante e logado). Sem INSERT/UPDATE/DELETE públicos:
-- apenas o script de coleta (service role) grava e apaga.
drop policy if exists "news_select" on public.news;
create policy "news_select" on public.news for select using (true);

-- =====================================================================
-- 17. CHAT — mensagens do grupo (texto, foto, áudio e arquivo)
-- =====================================================================
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'text' check (type in ('text', 'image', 'audio', 'file')),
  content text,
  media_url text,
  file_name text,
  file_size bigint,
  mime_type text,
  audio_duration integer,
  reply_to_id uuid references public.chat_messages(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_created_at on public.chat_messages (created_at desc);

alter table public.chat_messages enable row level security;

-- Leitura pública (modo visitante lê o chat).
drop policy if exists "chat_messages_select" on public.chat_messages;
create policy "chat_messages_select" on public.chat_messages for select using (true);

-- Só autenticado envia, e sempre em nome próprio.
drop policy if exists "chat_messages_insert" on public.chat_messages;
create policy "chat_messages_insert" on public.chat_messages for insert to authenticated
  with check (auth.uid() = user_id);

-- Só o dono apaga a própria mensagem.
drop policy if exists "chat_messages_owner_delete" on public.chat_messages;
create policy "chat_messages_owner_delete" on public.chat_messages for delete to authenticated
  using (auth.uid() = user_id);

-- Storage: bucket público "chat-media" (arquivos salvos em "<uid>/nome").
insert into storage.buckets (id, name, public)
values ('chat-media', 'chat-media', true)
on conflict (id) do nothing;

drop policy if exists "chat_media_public_read" on storage.objects;
create policy "chat_media_public_read" on storage.objects
  for select using (bucket_id = 'chat-media');

drop policy if exists "chat_media_auth_insert" on storage.objects;
create policy "chat_media_auth_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'chat-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "chat_media_owner_delete" on storage.objects;
create policy "chat_media_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'chat-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- Realtime na tabela (idempotente).
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;

-- =====================================================================
-- 18. PERFIL — IDs de jogos (jsonb nullable)
-- =====================================================================
alter table public.profiles add column if not exists game_ids jsonb;

-- =====================================================================
-- 19. AVISOS (mural rápido de ausências e recados)
-- =====================================================================
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'geral' check (category in ('ausencia','online','pc','geral','urgente')),
  content text not null check (char_length(content) <= 280),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_notices_created_at on public.notices (created_at desc);

create table if not exists public.notice_acks (
  id uuid primary key default gen_random_uuid(),
  notice_id uuid not null references public.notices(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (notice_id, user_id)
);

alter table public.notices enable row level security;
alter table public.notice_acks enable row level security;

drop policy if exists "notices_select" on public.notices;
create policy "notices_select" on public.notices for select using (true);
drop policy if exists "notices_insert" on public.notices;
create policy "notices_insert" on public.notices for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "notices_update" on public.notices;
create policy "notices_update" on public.notices for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "notices_delete" on public.notices;
create policy "notices_delete" on public.notices for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "notice_acks_select" on public.notice_acks;
create policy "notice_acks_select" on public.notice_acks for select using (true);
drop policy if exists "notice_acks_insert" on public.notice_acks;
create policy "notice_acks_insert" on public.notice_acks for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "notice_acks_delete" on public.notice_acks;
create policy "notice_acks_delete" on public.notice_acks for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 20. CHAT — reações nas bolhas
-- =====================================================================
create table if not exists public.chat_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji)
);

alter table public.chat_reactions enable row level security;

drop policy if exists "chat_reactions_select" on public.chat_reactions;
create policy "chat_reactions_select" on public.chat_reactions for select using (true);
drop policy if exists "chat_reactions_insert" on public.chat_reactions;
create policy "chat_reactions_insert" on public.chat_reactions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "chat_reactions_delete" on public.chat_reactions;
create policy "chat_reactions_delete" on public.chat_reactions for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 21. CHAT — mensagem fixada (linha única, id = 1)
-- =====================================================================
create table if not exists public.chat_pinned (
  id int primary key default 1 check (id = 1),
  message_id uuid references public.chat_messages(id) on delete set null,
  pinned_by uuid references public.profiles(id) on delete set null,
  pinned_at timestamptz default now()
);

alter table public.chat_pinned enable row level security;

drop policy if exists "chat_pinned_select" on public.chat_pinned;
create policy "chat_pinned_select" on public.chat_pinned for select using (true);
drop policy if exists "chat_pinned_insert" on public.chat_pinned;
create policy "chat_pinned_insert" on public.chat_pinned for insert to authenticated with check (true);
drop policy if exists "chat_pinned_update" on public.chat_pinned;
create policy "chat_pinned_update" on public.chat_pinned for update to authenticated using (true) with check (true);

-- =====================================================================
-- 22. BORA CALL? — chamadas rápidas e RSVP
-- =====================================================================
create table if not exists public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_title text not null,
  scheduled_for text,
  note text,
  is_active boolean default true,
  created_at timestamptz not null default now()
);

create table if not exists public.call_rsvps (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.call_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('in','late','out')),
  created_at timestamptz not null default now(),
  unique (session_id, user_id)
);

alter table public.call_sessions enable row level security;
alter table public.call_rsvps enable row level security;

drop policy if exists "call_sessions_select" on public.call_sessions;
create policy "call_sessions_select" on public.call_sessions for select using (true);
drop policy if exists "call_sessions_insert" on public.call_sessions;
create policy "call_sessions_insert" on public.call_sessions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "call_sessions_update" on public.call_sessions;
create policy "call_sessions_update" on public.call_sessions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "call_sessions_delete" on public.call_sessions;
create policy "call_sessions_delete" on public.call_sessions for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "call_rsvps_select" on public.call_rsvps;
create policy "call_rsvps_select" on public.call_rsvps for select using (true);
drop policy if exists "call_rsvps_insert" on public.call_rsvps;
create policy "call_rsvps_insert" on public.call_rsvps for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "call_rsvps_update" on public.call_rsvps;
create policy "call_rsvps_update" on public.call_rsvps for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "call_rsvps_delete" on public.call_rsvps;
create policy "call_rsvps_delete" on public.call_rsvps for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 23. COMENTÁRIOS EM SETUPS
-- =====================================================================
create table if not exists public.setup_comments (
  id uuid primary key default gen_random_uuid(),
  setup_id uuid not null references public.setups(id) on delete cascade,
  upgrade_id uuid references public.upgrades(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_setup_comments_setup_id on public.setup_comments (setup_id);

alter table public.setup_comments enable row level security;

drop policy if exists "setup_comments_select" on public.setup_comments;
create policy "setup_comments_select" on public.setup_comments for select using (true);
drop policy if exists "setup_comments_insert" on public.setup_comments;
create policy "setup_comments_insert" on public.setup_comments for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "setup_comments_delete" on public.setup_comments;
create policy "setup_comments_delete" on public.setup_comments for delete to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 24. NOTIFICAÇÕES (sininho in-app)
-- =====================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  link text not null,
  read boolean default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_recipient on public.notifications (recipient_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "notifications_select" on public.notifications;
create policy "notifications_select" on public.notifications for select to authenticated using (auth.uid() = recipient_id);
drop policy if exists "notifications_update" on public.notifications;
create policy "notifications_update" on public.notifications for update to authenticated using (auth.uid() = recipient_id) with check (auth.uid() = recipient_id);
drop policy if exists "notifications_delete" on public.notifications;
create policy "notifications_delete" on public.notifications for delete to authenticated using (auth.uid() = recipient_id);
drop policy if exists "notifications_insert" on public.notifications;
create policy "notifications_insert" on public.notifications for insert to authenticated
  with check (auth.uid() = actor_id and recipient_id <> auth.uid());

-- =====================================================================
-- 25. REALTIME — ativa as tabelas novas de forma idempotente
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'notices','notice_acks','chat_reactions','chat_pinned','call_sessions','call_rsvps','notifications'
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
-- Fim. Depois de rodar, desative "Confirm email" em Authentication > Providers > Email.
-- =====================================================================
