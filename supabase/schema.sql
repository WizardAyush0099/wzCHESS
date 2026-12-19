-- =====================================================================
-- wzChess — Supabase / PostgreSQL schema
-- =====================================================================
-- Identity model
--   wzChess uses Clerk as its identity provider. Clerk user ids are text
--   (for example "user_2abc..."), so every user_id column is TEXT and
--   RLS reads the JWT "sub" claim with the helper public.current_user_id().
--   With Supabase's native auth (or a Clerk/Supabase JWT template that
--   copies the Clerk id into "sub") the same helper works, because the
--   subject is always the signed-in user's id. No user ids are invented
--   or generated in this schema.
--
-- Security model
--   * RLS is enabled on every table below.
--   * Clients use the anon/public key only. The service-role key must
--     never be shipped to a browser. Server-side work (rated games,
--     matchmaking, ratings, notifications for other users, moderation
--     actions) must run in Edge Functions or a trusted server using the
--     service-role key from server secrets.
--   * Online chess moves and clocks must be validated on the server.
--     Tables rooms / room_moves are included for that service. RLS
--     prevents players from reading other people's rooms, but a player
--     could still write to their own room row; therefore room state
--     changes for rated or public play must go through an Edge Function
--     that uses the service role and re-checks every move with a chess
--     rules engine (chess.js or equivalent) before writing.
--   * Leaderboards read player_ratings. Clients cannot write ratings:
--     only the server (service role) updates them.
--
-- Run this file once in the Supabase SQL editor (or `supabase db push`).
-- It is written to be re-runnable: tables use IF NOT EXISTS, policies
-- and triggers are dropped/recreated, and functions use CREATE OR REPLACE.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Core account tables
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id text primary key,                              -- Clerk user id (JWT sub)
  email text not null,
  username text not null unique,
  display_name text not null,
  avatar_url text,
  avatar_color text not null default '#1f925d',
  cover_url text,
  bio text not null default '',
  country text not null default '',
  experience text not null default 'new' check (experience in ('new','casual','club','advanced')),
  playing_style text not null default 'balanced' check (playing_style in ('balanced','aggressive','positional','tactical')),
  is_public boolean not null default true,
  onboarding_complete boolean not null default false,
  title text,
  xp integer not null default 0 check (xp >= 0),
  role text not null default 'player' check (role in ('player','admin')),
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
comment on table public.profiles is 'One row per Clerk user. id = Clerk user id = JWT sub.';

create table if not exists public.user_preferences (
  user_id text primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark','light','system')),
  board_theme text not null default 'wz-green',
  piece_set text not null default 'cburnett' check (piece_set in ('cburnett','merida','alpha')),
  settings jsonb not null default '{}'::jsonb,     -- full Preferences object (sound, analysis, play defaults)
  updated_at timestamptz not null default now()
);

create table if not exists public.player_ratings (
  user_id text not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('bullet','blitz','rapid','classical','daily','puzzle')),
  rating integer,
  games integer not null default 0,
  peak integer,
  updated_at timestamptz not null default now(),
  primary key (user_id, category),
  constraint player_ratings_rating_range check (rating is null or (rating >= 400 and rating <= 3500))
);
comment on table public.player_ratings is 'Chess categories start NULL (unrated). Puzzle starts at 1200. Written only by server/service role.';

create table if not exists public.rating_history (
  id bigint generated always as identity primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  category text not null,
  rating integer not null,
  recorded_at timestamptz not null default now()
);
create index if not exists idx_rating_history_user on public.rating_history(user_id, category, recorded_at desc);

-- ---------------------------------------------------------------------
-- 2. Games, moves and reviews
-- ---------------------------------------------------------------------

create table if not exists public.games (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('computer','bot','local','online-room','online','variant','tournament')),
  variant text not null default 'standard',
  bot_id text,
  opponent_name text not null,
  opponent_avatar text,
  opponent_user_id text references public.profiles(id) on delete set null,
  player_color char(1) not null check (player_color in ('w','b')),
  player_name text not null,
  white_name text not null,
  black_name text not null,
  player_rating integer,
  opponent_rating integer,
  result text not null check (result in ('win','loss','draw')),
  reason text not null,
  pgn text not null default '',
  start_fen text not null,
  final_fen text not null,
  time_control jsonb not null,
  rated boolean not null default false,
  duration_ms bigint not null default 0,
  opening_name text,
  opening_eco text,
  accuracy numeric(5,2),
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_games_user_created on public.games(user_id, created_at desc);
create index if not exists idx_games_source on public.games(source);

create table if not exists public.game_moves (
  game_id text not null references public.games(id) on delete cascade,
  ply integer not null check (ply >= 1),
  move_number integer not null,
  color char(1) not null check (color in ('w','b')),
  san text not null,
  uci text not null,
  from_sq text not null,
  to_sq text not null,
  promotion text,
  fen_before text not null,
  fen_after text not null,
  time_spent_ms integer,
  clock_ms integer,
  primary key (game_id, ply)
);

create table if not exists public.game_analysis (
  game_id text primary key references public.games(id) on delete cascade,
  user_id text not null references public.profiles(id) on delete cascade,
  depth integer not null default 12,
  engine text not null default 'Stockfish 19 Lite (single-thread WASM)',
  summary jsonb not null,                          -- accuracy, counts, eval graph, phase accuracy
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.move_classifications (
  game_id text not null references public.game_analysis(game_id) on delete cascade,
  ply integer not null,
  move_number integer not null,
  color char(1) not null check (color in ('w','b')),
  san text not null,
  uci text not null,
  fen_before text not null,
  fen_after text not null,
  eval_before integer not null,                    -- White-perspective centipawns (clamped scale)
  eval_after integer not null,
  best_move text not null,
  best_san text not null,
  best_line jsonb not null default '[]'::jsonb,
  second_best_move text,
  second_best_eval integer,
  played_best boolean not null default false,
  classification text not null check (classification in ('brilliant','great','best','excellent','good','book','inaccuracy','mistake','blunder','missed-win','only-move','forced')),
  cp_loss numeric(8,2) not null default 0,
  accuracy numeric(5,1) not null default 0,
  explanation text not null default '',
  phase text not null default 'middlegame' check (phase in ('opening','middlegame','endgame')),
  is_sacrifice boolean not null default false,
  time_spent_ms integer,
  primary key (game_id, ply)
);

create table if not exists public.analysis_collections (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  name text not null,
  description text not null default '',
  color text not null default '#1f925d',
  created_at timestamptz not null default now()
);
create index if not exists idx_collections_user on public.analysis_collections(user_id);

create table if not exists public.saved_highlights (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  game_id text not null references public.games(id) on delete cascade,
  ply integer not null,
  move_number integer not null,
  color char(1) not null check (color in ('w','b')),
  san text not null,
  uci text not null,
  fen_before text not null,
  fen_after text not null,
  classification text not null check (classification in ('brilliant','great','best','excellent','good','book','inaccuracy','mistake','blunder','missed-win','only-move','forced')),
  explanation text not null default '',
  best_line jsonb not null default '[]'::jsonb,
  opponent_name text not null default '',
  opening_name text,
  played_at timestamptz not null,
  tags text[] not null default '{}',
  note text not null default '',
  collection_id text references public.analysis_collections(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (game_id, ply)
);
create index if not exists idx_highlights_user on public.saved_highlights(user_id, played_at desc);

create table if not exists public.saved_mistakes (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  game_id text not null references public.games(id) on delete cascade,
  ply integer not null,
  move_number integer not null,
  color char(1) not null check (color in ('w','b')),
  san text not null,
  uci text not null,
  fen_before text not null,
  fen_after text not null,
  classification text not null check (classification in ('inaccuracy','mistake','blunder','missed-win')),
  cp_loss numeric(8,2) not null default 0,
  best_move text not null,
  best_san text not null,
  explanation text not null default '',
  opponent_name text not null default '',
  opening_name text,
  played_at timestamptz not null,
  attempts integer not null default 0,
  solved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (game_id, ply)
);
create index if not exists idx_mistakes_user on public.saved_mistakes(user_id, played_at desc);

create table if not exists public.saved_analyses (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  start_fen text not null,
  moves jsonb not null default '[]'::jsonb,        -- SAN strings
  comments jsonb not null default '{}'::jsonb,     -- { plyIndex: text }
  arrows jsonb not null default '[]'::jsonb,       -- [{ from, to, color }]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_saved_analyses_user on public.saved_analyses(user_id, updated_at desc);

-- ---------------------------------------------------------------------
-- 3. Bots and practice
-- ---------------------------------------------------------------------

create table if not exists public.custom_bots (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  name text not null,
  avatar text not null default '🤖',
  color text not null default '#1f925d',
  elo integer not null default 1200,
  style text not null default 'balanced',
  aggression integer not null default 50 check (aggression between 0 and 100),
  defense integer not null default 50 check (defense between 0 and 100),
  tactical integer not null default 50 check (tactical between 0 and 100),
  randomness integer not null default 10 check (randomness between 0 and 100),
  opening text not null default 'any',
  dialogue_style text not null default 'friendly',
  created_at timestamptz not null default now()
);
create index if not exists idx_custom_bots_user on public.custom_bots(user_id);

create table if not exists public.bot_games (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  bot_id text not null,                            -- preset bot id or custom_bots.id
  is_custom boolean not null default false,
  game_id text references public.games(id) on delete set null,
  result text not null check (result in ('win','loss','draw')),
  created_at timestamptz not null default now()
);
create index if not exists idx_bot_games_user on public.bot_games(user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 4. Puzzles, lessons, openings, achievements (content)
-- ---------------------------------------------------------------------

create table if not exists public.puzzles (
  id text primary key,                             -- Lichess puzzle id
  fen text not null,
  moves text[] not null,                           -- UCI; moves[0] is the opponent setup move
  rating integer not null,
  themes text[] not null default '{}',
  categories text[] not null default '{}',
  game_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.puzzle_attempts (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  puzzle_id text not null references public.puzzles(id) on delete cascade,
  puzzle_rating integer not null,
  user_rating_before integer not null,
  user_rating_after integer not null,
  success boolean not null,
  time_ms integer not null default 0,
  mode text not null check (mode in ('daily','rush','streak','train')),
  created_at timestamptz not null default now()
);
create index if not exists idx_puzzle_attempts_user on public.puzzle_attempts(user_id, created_at desc);

create table if not exists public.lessons (
  id text primary key,
  title text not null,
  category text not null check (category in ('Basics','Tactics','Openings','Endgames','Strategy')),
  level text not null check (level in ('Beginner','Intermediate','Advanced')),
  minutes integer not null default 5,
  summary text not null default '',
  coach_id text not null,
  steps jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.coach_progress (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  coach_id text not null,
  lesson_id text not null,                         -- lesson id or endgame position id
  completed_steps text[] not null default '{}',
  completed boolean not null default false,
  last_active_at timestamptz not null default now(),
  unique (user_id, coach_id, lesson_id)
);
create index if not exists idx_coach_progress_user on public.coach_progress(user_id);

create table if not exists public.openings (
  id text primary key,
  eco text not null,
  name text not null,
  family text not null,
  side text not null check (side in ('white','black','both')),
  moves text[] not null,
  description text not null default '',
  ideas text[] not null default '{}',
  level text not null check (level in ('beginner','intermediate','advanced')),
  created_at timestamptz not null default now()
);

create table if not exists public.opening_repertoires (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  name text not null,
  side text not null check (side in ('white','black')),
  opening_ids text[] not null default '{}',
  notes jsonb not null default '{}'::jsonb,
  progress jsonb not null default '{}'::jsonb,     -- { openingId: { correct, wrong, lastPracticedAt } }
  created_at timestamptz not null default now()
);
create index if not exists idx_repertoires_user on public.opening_repertoires(user_id);

create table if not exists public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  icon text not null default 'Trophy',
  tier text not null check (tier in ('bronze','silver','gold','legend')),
  xp integer not null default 0,
  sort_order integer not null default 0
);

create table if not exists public.user_achievements (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);
create index if not exists idx_user_achievements_user on public.user_achievements(user_id);

-- ---------------------------------------------------------------------
-- 5. Social: friends, challenges, clubs, messages, notifications
-- ---------------------------------------------------------------------

create table if not exists public.friendships (
  id text primary key,
  requester_id text not null references public.profiles(id) on delete cascade,
  addressee_id text not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id)
);
create index if not exists idx_friendships_requester on public.friendships(requester_id);
create index if not exists idx_friendships_addressee on public.friendships(addressee_id);

create table if not exists public.challenges (
  id text primary key,
  from_user_id text not null references public.profiles(id) on delete cascade,
  to_user_id text references public.profiles(id) on delete cascade,   -- NULL = open challenge
  room_code text not null,
  time_control_id text not null default '10+0',
  status text not null default 'open' check (status in ('open','accepted','declined','expired')),
  created_at timestamptz not null default now()
);
create index if not exists idx_challenges_to on public.challenges(to_user_id, status);
create index if not exists idx_challenges_from on public.challenges(from_user_id, status);

create table if not exists public.clubs (
  id text primary key,
  name text not null,
  slug text not null unique,
  description text not null default '',
  owner_id text not null references public.profiles(id) on delete cascade,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.club_members (
  id text primary key,
  club_id text not null references public.clubs(id) on delete cascade,
  user_id text not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  unique (club_id, user_id)
);
create index if not exists idx_club_members_user on public.club_members(user_id);

create table if not exists public.messages (
  id text primary key,
  from_user_id text not null references public.profiles(id) on delete cascade,
  to_user_id text not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint messages_no_self check (from_user_id <> to_user_id)
);
create index if not exists idx_messages_from on public.messages(from_user_id, created_at desc);
create index if not exists idx_messages_to on public.messages(to_user_id, created_at desc);

create table if not exists public.notifications (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('friend','challenge','tournament','message','club','achievement','rating','analysis','system')),
  title text not null,
  body text not null default '',
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user on public.notifications(user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 6. Tournaments
-- ---------------------------------------------------------------------

create table if not exists public.tournaments (
  id text primary key,
  name text not null,
  description text not null default '',
  format text not null check (format in ('arena','swiss','round-robin')),
  time_control jsonb not null,
  max_players integer not null default 8 check (max_players between 2 and 256),
  starts_at timestamptz not null,
  is_public boolean not null default true,
  created_by text not null references public.profiles(id) on delete cascade,
  club_id text references public.clubs(id) on delete set null,
  status text not null default 'upcoming' check (status in ('upcoming','active','completed')),
  created_at timestamptz not null default now()
);
create index if not exists idx_tournaments_status on public.tournaments(status, starts_at);

create table if not exists public.tournament_players (
  id text primary key,
  tournament_id text not null references public.tournaments(id) on delete cascade,
  user_id text not null references public.profiles(id) on delete cascade,
  score numeric(6,1) not null default 0,
  joined_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);
create index if not exists idx_tournament_players_tournament on public.tournament_players(tournament_id);

create table if not exists public.tournament_rounds (
  id text primary key,
  tournament_id text not null references public.tournaments(id) on delete cascade,
  round_number integer not null check (round_number >= 1),
  white_user_id text references public.profiles(id) on delete set null,
  black_user_id text references public.profiles(id) on delete set null,
  white_score numeric(3,1),
  black_score numeric(3,1),
  status text not null default 'pending' check (status in ('pending','reported','bye')),
  created_at timestamptz not null default now()
);
create index if not exists idx_tournament_rounds_tournament on public.tournament_rounds(tournament_id, round_number);

create table if not exists public.tournament_results (
  id text primary key,
  round_id text not null references public.tournament_rounds(id) on delete cascade,
  tournament_id text not null references public.tournaments(id) on delete cascade,
  white_user_id text references public.profiles(id) on delete set null,
  black_user_id text references public.profiles(id) on delete set null,
  white_score numeric(3,1) not null check (white_score in (0,0.5,1)),
  black_score numeric(3,1) not null check (black_score in (0,0.5,1)),
  reported_by text references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint tournament_results_scores_sum check (white_score + black_score = 1)
);
create index if not exists idx_tournament_results_tournament on public.tournament_results(tournament_id);

-- ---------------------------------------------------------------------
-- 7. Moderation and admin
-- ---------------------------------------------------------------------

create table if not exists public.reports (
  id text primary key,
  reporter_id text not null references public.profiles(id) on delete cascade,
  target_user_id text references public.profiles(id) on delete set null,
  target_name text not null,
  category text not null default 'Other',
  details text not null default '',
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists idx_reports_status on public.reports(status, created_at desc);

create table if not exists public.blocked_users (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  blocked_user_id text not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, blocked_user_id),
  constraint blocked_users_no_self check (user_id <> blocked_user_id)
);
create index if not exists idx_blocked_users_user on public.blocked_users(user_id);

create table if not exists public.admin_audit (
  id text primary key,
  admin_id text not null references public.profiles(id) on delete set null,
  action text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_audit_created on public.admin_audit(created_at desc);

-- ---------------------------------------------------------------------
-- 8. Server-authoritative online rooms (for the matchmaking service)
-- ---------------------------------------------------------------------
-- These tables are the storage layer for internet multiplayer. The
-- browser does NOT write final move/clock state directly. An Edge Function
-- (service role) must:
--   1. verify the caller owns the seat,
--   2. verify the move is legal in the stored FEN,
--   3. verify the move arrived on the correct turn and the clock did not expire,
--   4. update rooms + append a room_moves row in one transaction,
--   5. update ratings only for rated games when the game ends.
-- ---------------------------------------------------------------------

create table if not exists public.rooms (
  code text primary key,                           -- 6-character private room code (uppercase)
  host_id text not null references public.profiles(id) on delete cascade,
  guest_id text references public.profiles(id) on delete set null,
  host_name text not null default '',
  guest_name text,
  time_control jsonb not null,
  host_color char(1) check (host_color in ('w','b')),
  status text not null default 'waiting' check (status in ('waiting','playing','ended','abandoned')),
  fen text not null,
  last_move_from text,
  last_move_to text,
  white_ms bigint,
  black_ms bigint,
  active_color char(1) check (active_color in ('w','b')),
  last_move_at timestamptz,
  draw_offer text check (draw_offer in ('host','guest')),
  rematch_offer text check (rematch_offer in ('host','guest')),
  result jsonb,                                    -- { winner: "w"|"b"|null, reason: "checkmate"|... }
  rated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_rooms_host on public.rooms(host_id);
create index if not exists idx_rooms_guest on public.rooms(guest_id);

create table if not exists public.room_moves (
  room_code text not null references public.rooms(code) on delete cascade,
  ply integer not null check (ply >= 1),
  by_user_id text references public.profiles(id) on delete set null,
  color char(1) not null check (color in ('w','b')),
  san text not null,
  uci text not null,
  fen_before text not null,
  fen_after text not null,
  clock_ms integer,
  created_at timestamptz not null default now(),
  primary key (room_code, ply)
);

create table if not exists public.room_chat (
  id bigint generated always as identity primary key,
  room_code text not null references public.rooms(code) on delete cascade,
  user_id text references public.profiles(id) on delete set null,
  display_name text not null default 'Player',
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists idx_room_chat_room on public.room_chat(room_code, created_at);

-- ---------------------------------------------------------------------
-- 9. Helper functions for RLS
-- ---------------------------------------------------------------------

create or replace function public.current_user_id()
returns text
language sql
stable
as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claims', true)::jsonb ->> 'sub',
      current_setting('request.jwt.claim.sub', true)
    ),
    ''
  );
$$;
comment on function public.current_user_id() is 'Signed-in user id from the JWT sub claim (Clerk user id). NULL when anonymous.';

create or replace function public.jwt_role()
returns text
language sql
stable
as $$
  select coalesce(
    current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'role',
    current_setting('request.jwt.claims', true)::jsonb ->> 'role',
    ''
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.jwt_role() = 'admin'
     or exists (
       select 1 from public.profiles p
       where p.id = public.current_user_id() and p.role = 'admin'
     );
$$;
comment on function public.is_admin() is 'True for a JWT app_metadata.role = admin or a profiles.role = admin row. Never trust a user-editable field alone; set roles with the service role.';

create or replace function public.is_club_member(target_club text, uid text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.club_members m where m.club_id = target_club and m.user_id = uid);
$$;

create or replace function public.is_club_owner(target_club text, uid text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.clubs c where c.id = target_club and c.owner_id = uid);
$$;

create or replace function public.is_tournament_participant(tid text, uid text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.tournament_players p where p.tournament_id = tid and p.user_id = uid);
$$;

create or replace function public.is_tournament_organizer(tid text, uid text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.tournaments t where t.id = tid and t.created_by = uid);
$$;

create or replace function public.is_blocked_between(a text, b text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.blocked_users x
    where (x.user_id = a and x.blocked_user_id = b) or (x.user_id = b and x.blocked_user_id = a)
  );
$$;

create or replace function public.tournament_is_visible(tid text, uid text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.tournaments t
    where t.id = tid and (
      t.is_public = true
      or t.created_by = uid
      or public.is_tournament_participant(t.id, uid)
    )
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 10. Triggers (updated_at only; business rules live on the server)
-- ---------------------------------------------------------------------

drop trigger if exists trg_profiles_updated on public.profiles;
-- profiles has no updated_at column; last_seen_at is updated by the app/server.

drop trigger if exists trg_preferences_updated on public.user_preferences;
create trigger trg_preferences_updated before update on public.user_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists trg_ratings_updated on public.player_ratings;
create trigger trg_ratings_updated before update on public.player_ratings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_game_analysis_updated on public.game_analysis;
create trigger trg_game_analysis_updated before update on public.game_analysis
  for each row execute function public.set_updated_at();

drop trigger if exists trg_saved_analyses_updated on public.saved_analyses;
create trigger trg_saved_analyses_updated before update on public.saved_analyses
  for each row execute function public.set_updated_at();

drop trigger if exists trg_rooms_updated on public.rooms;
create trigger trg_rooms_updated before update on public.rooms
  for each row execute function public.set_updated_at();

-- Keep auth metadata in sync when a local profile syncs from Clerk (optional helper).
-- The app writes profiles through the API; never derive identity from client-supplied ids.

-- ---------------------------------------------------------------------
-- 11. Row Level Security
-- ---------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.player_ratings enable row level security;
alter table public.rating_history enable row level security;
alter table public.games enable row level security;
alter table public.game_moves enable row level security;
alter table public.game_analysis enable row level security;
alter table public.move_classifications enable row level security;
alter table public.analysis_collections enable row level security;
alter table public.saved_highlights enable row level security;
alter table public.saved_mistakes enable row level security;
alter table public.saved_analyses enable row level security;
alter table public.custom_bots enable row level security;
alter table public.bot_games enable row level security;
alter table public.puzzles enable row level security;
alter table public.puzzle_attempts enable row level security;
alter table public.lessons enable row level security;
alter table public.coach_progress enable row level security;
alter table public.openings enable row level security;
alter table public.opening_repertoires enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.friendships enable row level security;
alter table public.challenges enable row level security;
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_players enable row level security;
alter table public.tournament_rounds enable row level security;
alter table public.tournament_results enable row level security;
alter table public.reports enable row level security;
alter table public.blocked_users enable row level security;
alter table public.admin_audit enable row level security;
alter table public.rooms enable row level security;
alter table public.room_moves enable row level security;
alter table public.room_chat enable row level security;

-- ---- profiles ----
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (is_public = true or id = public.current_user_id() or public.is_admin());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = public.current_user_id());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = public.current_user_id())
  with check (id = public.current_user_id());

-- Users must not be able to promote themselves to admin or edit XP directly.
-- Column-level privileges protect role/xp; all other columns stay editable.
revoke update on public.profiles from authenticated;
grant update (email, username, display_name, avatar_url, avatar_color, cover_url, bio, country,
              experience, playing_style, is_public, onboarding_complete, title, last_seen_at)
  on public.profiles to authenticated;

-- ---- preferences (private) ----
drop policy if exists preferences_all_own on public.user_preferences;
create policy preferences_all_own on public.user_preferences
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

-- ---- ratings: readable for leaderboards, written by the server only ----
drop policy if exists ratings_select_all on public.player_ratings;
create policy ratings_select_all on public.player_ratings
  for select to authenticated
  using (true);
-- No insert/update/delete policy for authenticated: use the service role.

drop policy if exists rating_history_select_own on public.rating_history;
create policy rating_history_select_own on public.rating_history
  for select to authenticated
  using (user_id = public.current_user_id());
-- No client writes.

-- ---- games ----
drop policy if exists games_all_own on public.games;
create policy games_all_own on public.games
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists game_moves_all_own on public.game_moves;
create policy game_moves_all_own on public.game_moves
  for all to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.user_id = public.current_user_id()))
  with check (exists (select 1 from public.games g where g.id = game_id and g.user_id = public.current_user_id()));

drop policy if exists game_analysis_all_own on public.game_analysis;
create policy game_analysis_all_own on public.game_analysis
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists move_classifications_all_own on public.move_classifications;
create policy move_classifications_all_own on public.move_classifications
  for all to authenticated
  using (exists (select 1 from public.game_analysis a where a.game_id = game_id and a.user_id = public.current_user_id()))
  with check (exists (select 1 from public.game_analysis a where a.game_id = game_id and a.user_id = public.current_user_id()));

-- ---- study material (private) ----
drop policy if exists collections_all_own on public.analysis_collections;
create policy collections_all_own on public.analysis_collections
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists highlights_all_own on public.saved_highlights;
create policy highlights_all_own on public.saved_highlights
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists mistakes_all_own on public.saved_mistakes;
create policy mistakes_all_own on public.saved_mistakes
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists saved_analyses_all_own on public.saved_analyses;
create policy saved_analyses_all_own on public.saved_analyses
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

-- ---- bots ----
drop policy if exists custom_bots_all_own on public.custom_bots;
create policy custom_bots_all_own on public.custom_bots
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists bot_games_all_own on public.bot_games;
create policy bot_games_all_own on public.bot_games
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

-- ---- content: read-only for clients ----
drop policy if exists puzzles_read on public.puzzles;
create policy puzzles_read on public.puzzles for select to authenticated using (true);

drop policy if exists lessons_read on public.lessons;
create policy lessons_read on public.lessons for select to authenticated using (true);

drop policy if exists openings_read on public.openings;
create policy openings_read on public.openings for select to authenticated using (true);

drop policy if exists achievements_read on public.achievements;
create policy achievements_read on public.achievements for select to authenticated using (true);

-- ---- puzzle attempts: own rows; rating updates happen on the server ----
drop policy if exists puzzle_attempts_select_own on public.puzzle_attempts;
create policy puzzle_attempts_select_own on public.puzzle_attempts
  for select to authenticated
  using (user_id = public.current_user_id());

drop policy if exists puzzle_attempts_insert_own on public.puzzle_attempts;
create policy puzzle_attempts_insert_own on public.puzzle_attempts
  for insert to authenticated
  with check (user_id = public.current_user_id());
-- No update/delete: attempts are an append-only log written together with a server rating update.

-- ---- coach progress & repertoires (private) ----
drop policy if exists coach_progress_all_own on public.coach_progress;
create policy coach_progress_all_own on public.coach_progress
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists repertoires_all_own on public.opening_repertoires;
create policy repertoires_all_own on public.opening_repertoires
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

-- ---- user achievements: read own; server grants ----
drop policy if exists user_achievements_select_own on public.user_achievements;
create policy user_achievements_select_own on public.user_achievements
  for select to authenticated
  using (user_id = public.current_user_id());
-- No client writes: achievements are granted by the server after validating events.

-- ---- friendships ----
drop policy if exists friendships_select_party on public.friendships;
create policy friendships_select_party on public.friendships
  for select to authenticated
  using (requester_id = public.current_user_id() or addressee_id = public.current_user_id() or public.is_admin());

drop policy if exists friendships_insert_requester on public.friendships;
create policy friendships_insert_requester on public.friendships
  for insert to authenticated
  with check (
    requester_id = public.current_user_id()
    and status = 'pending'
    and not public.is_blocked_between(requester_id, addressee_id)
  );

drop policy if exists friendships_update_party on public.friendships;
create policy friendships_update_party on public.friendships
  for update to authenticated
  using (requester_id = public.current_user_id() or addressee_id = public.current_user_id())
  with check (requester_id = public.current_user_id() or addressee_id = public.current_user_id());

drop policy if exists friendships_delete_party on public.friendships;
create policy friendships_delete_party on public.friendships
  for delete to authenticated
  using (requester_id = public.current_user_id() or addressee_id = public.current_user_id() or public.is_admin());

-- ---- challenges ----
drop policy if exists challenges_select_party on public.challenges;
create policy challenges_select_party on public.challenges
  for select to authenticated
  using (
    from_user_id = public.current_user_id()
    or to_user_id = public.current_user_id()
    or (to_user_id is null and status = 'open' and public.current_user_id() is not null)
  );

drop policy if exists challenges_insert_from on public.challenges;
create policy challenges_insert_from on public.challenges
  for insert to authenticated
  with check (from_user_id = public.current_user_id() and (to_user_id is null or not public.is_blocked_between(from_user_id, to_user_id)));

drop policy if exists challenges_update_party on public.challenges;
create policy challenges_update_party on public.challenges
  for update to authenticated
  using (from_user_id = public.current_user_id() or to_user_id = public.current_user_id() or (to_user_id is null and status = 'open'))
  with check (from_user_id = public.current_user_id() or to_user_id = public.current_user_id());

drop policy if exists challenges_delete_from on public.challenges;
create policy challenges_delete_from on public.challenges
  for delete to authenticated
  using (from_user_id = public.current_user_id() or public.is_admin());

-- ---- clubs ----
drop policy if exists clubs_select_visible on public.clubs;
create policy clubs_select_visible on public.clubs
  for select to authenticated
  using (is_public = true or owner_id = public.current_user_id() or public.is_club_member(id, public.current_user_id()) or public.is_admin());

drop policy if exists clubs_insert_owner on public.clubs;
create policy clubs_insert_owner on public.clubs
  for insert to authenticated
  with check (owner_id = public.current_user_id());

drop policy if exists clubs_update_owner on public.clubs;
create policy clubs_update_owner on public.clubs
  for update to authenticated
  using (owner_id = public.current_user_id())
  with check (owner_id = public.current_user_id());

drop policy if exists clubs_delete_owner on public.clubs;
create policy clubs_delete_owner on public.clubs
  for delete to authenticated
  using (owner_id = public.current_user_id() or public.is_admin());

drop policy if exists club_members_select_visible on public.club_members;
create policy club_members_select_visible on public.club_members
  for select to authenticated
  using (
    public.is_club_member(club_id, public.current_user_id())
    or user_id = public.current_user_id()
    or public.is_club_owner(club_id, public.current_user_id())
    or exists (select 1 from public.clubs c where c.id = club_id and c.is_public = true)
  );

drop policy if exists club_members_insert on public.club_members;
create policy club_members_insert on public.club_members
  for insert to authenticated
  with check (
    user_id = public.current_user_id()
    and role = 'member'
    and exists (select 1 from public.clubs c where c.id = club_id and c.is_public = true)
    or public.is_club_owner(club_id, public.current_user_id())
  );

drop policy if exists club_members_update_owner on public.club_members;
create policy club_members_update_owner on public.club_members
  for update to authenticated
  using (public.is_club_owner(club_id, public.current_user_id()))
  with check (public.is_club_owner(club_id, public.current_user_id()));

drop policy if exists club_members_delete on public.club_members;
create policy club_members_delete on public.club_members
  for delete to authenticated
  using (
    user_id = public.current_user_id()
    or public.is_club_owner(club_id, public.current_user_id())
    or public.is_admin()
  );

-- ---- messages ----
drop policy if exists messages_select_party on public.messages;
create policy messages_select_party on public.messages
  for select to authenticated
  using (from_user_id = public.current_user_id() or to_user_id = public.current_user_id());

drop policy if exists messages_insert_from on public.messages;
create policy messages_insert_from on public.messages
  for insert to authenticated
  with check (
    from_user_id = public.current_user_id()
    and not public.is_blocked_between(from_user_id, to_user_id)
  );

drop policy if exists messages_update_recipient on public.messages;
create policy messages_update_recipient on public.messages
  for update to authenticated
  using (to_user_id = public.current_user_id())
  with check (to_user_id = public.current_user_id());

drop policy if exists messages_delete_party on public.messages;
create policy messages_delete_party on public.messages
  for delete to authenticated
  using (from_user_id = public.current_user_id() or to_user_id = public.current_user_id() or public.is_admin());

-- ---- notifications ----
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (user_id = public.current_user_id());

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists notifications_delete_own on public.notifications;
create policy notifications_delete_own on public.notifications
  for delete to authenticated
  using (user_id = public.current_user_id() or public.is_admin());
-- No client INSERT policy. Notifications for other users are created by the server
-- (service role) or by SECURITY DEFINER functions after a validated action.

-- ---- tournaments ----
drop policy if exists tournaments_select_visible on public.tournaments;
create policy tournaments_select_visible on public.tournaments
  for select to authenticated
  using (public.tournament_is_visible(id, public.current_user_id()) or public.is_admin());

drop policy if exists tournaments_insert_creator on public.tournaments;
create policy tournaments_insert_creator on public.tournaments
  for insert to authenticated
  with check (created_by = public.current_user_id());

drop policy if exists tournaments_update_creator on public.tournaments;
create policy tournaments_update_creator on public.tournaments
  for update to authenticated
  using (created_by = public.current_user_id())
  with check (created_by = public.current_user_id());

drop policy if exists tournaments_delete_creator on public.tournaments;
create policy tournaments_delete_creator on public.tournaments
  for delete to authenticated
  using ((created_by = public.current_user_id() and status = 'upcoming') or public.is_admin());

drop policy if exists tournament_players_select_visible on public.tournament_players;
create policy tournament_players_select_visible on public.tournament_players
  for select to authenticated
  using (public.tournament_is_visible(tournament_id, public.current_user_id()) or public.is_admin());

drop policy if exists tournament_players_insert_self on public.tournament_players;
create policy tournament_players_insert_self on public.tournament_players
  for insert to authenticated
  with check (
    user_id = public.current_user_id()
    and score = 0
    and exists (
      select 1 from public.tournaments t
      where t.id = tournament_id and t.status in ('upcoming','active') and t.is_public = true
    )
  );
comment on policy tournament_players_insert_self on public.tournament_players is 'Self-join public open tournaments. The server should also enforce max_players inside a transaction; this policy does not.';

drop policy if exists tournament_players_update_organizer on public.tournament_players;
create policy tournament_players_update_organizer on public.tournament_players
  for update to authenticated
  using (public.is_tournament_organizer(tournament_id, public.current_user_id()))
  with check (public.is_tournament_organizer(tournament_id, public.current_user_id()));

drop policy if exists tournament_players_delete on public.tournament_players;
create policy tournament_players_delete on public.tournament_players
  for delete to authenticated
  using (
    (user_id = public.current_user_id() and not exists (
      select 1 from public.tournament_rounds r
      where r.tournament_id = tournament_players.tournament_id
        and r.status = 'pending'
        and (r.white_user_id = tournament_players.user_id or r.black_user_id = tournament_players.user_id)
    ))
    or public.is_tournament_organizer(tournament_id, public.current_user_id())
  );

drop policy if exists tournament_rounds_select_visible on public.tournament_rounds;
create policy tournament_rounds_select_visible on public.tournament_rounds
  for select to authenticated
  using (public.tournament_is_visible(tournament_id, public.current_user_id()) or public.is_admin());

drop policy if exists tournament_rounds_insert_organizer on public.tournament_rounds;
create policy tournament_rounds_insert_organizer on public.tournament_rounds
  for insert to authenticated
  with check (public.is_tournament_organizer(tournament_id, public.current_user_id()));

drop policy if exists tournament_rounds_update_organizer on public.tournament_rounds;
create policy tournament_rounds_update_organizer on public.tournament_rounds
  for update to authenticated
  using (public.is_tournament_organizer(tournament_id, public.current_user_id()))
  with check (public.is_tournament_organizer(tournament_id, public.current_user_id()));

drop policy if exists tournament_rounds_delete_organizer on public.tournament_rounds;
create policy tournament_rounds_delete_organizer on public.tournament_rounds
  for delete to authenticated
  using (public.is_tournament_organizer(tournament_id, public.current_user_id()));

drop policy if exists tournament_results_select_visible on public.tournament_results;
create policy tournament_results_select_visible on public.tournament_results
  for select to authenticated
  using (public.tournament_is_visible(tournament_id, public.current_user_id()) or public.is_admin());

drop policy if exists tournament_results_insert_organizer on public.tournament_results;
create policy tournament_results_insert_organizer on public.tournament_results
  for insert to authenticated
  with check (public.is_tournament_organizer(tournament_id, public.current_user_id()) and reported_by = public.current_user_id());

-- ---- moderation ----
drop policy if exists reports_insert_reporter on public.reports;
create policy reports_insert_reporter on public.reports
  for insert to authenticated
  with check (reporter_id = public.current_user_id() and status = 'open');

drop policy if exists reports_select_reporter_or_admin on public.reports;
create policy reports_select_reporter_or_admin on public.reports
  for select to authenticated
  using (reporter_id = public.current_user_id() or public.is_admin());

drop policy if exists reports_update_admin on public.reports;
create policy reports_update_admin on public.reports
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists blocked_users_all_own on public.blocked_users;
create policy blocked_users_all_own on public.blocked_users
  for all to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

drop policy if exists admin_audit_admin_only on public.admin_audit;
create policy admin_audit_admin_only on public.admin_audit
  for select to authenticated
  using (public.is_admin());

drop policy if exists admin_audit_insert_admin on public.admin_audit;
create policy admin_audit_insert_admin on public.admin_audit
  for insert to authenticated
  with check (public.is_admin() and admin_id = public.current_user_id());

-- ---- server-authoritative online rooms ----
-- Read access: host, guest, or any signed-in player looking at an open waiting room.
drop policy if exists rooms_select_party on public.rooms;
create policy rooms_select_party on public.rooms
  for select to authenticated
  using (
    host_id = public.current_user_id()
    or guest_id = public.current_user_id()
    or (status = 'waiting' and guest_id is null)
    or public.is_admin()
  );

drop policy if exists room_moves_select_party on public.room_moves;
create policy room_moves_select_party on public.room_moves
  for select to authenticated
  using (exists (
    select 1 from public.rooms r
    where r.code = room_code and (r.host_id = public.current_user_id() or r.guest_id = public.current_user_id() or public.is_admin())
  ));

drop policy if exists room_chat_select_party on public.room_chat;
create policy room_chat_select_party on public.room_chat
  for select to authenticated
  using (exists (
    select 1 from public.rooms r
    where r.code = room_code and (r.host_id = public.current_user_id() or r.guest_id = public.current_user_id() or public.is_admin())
  ));

drop policy if exists room_chat_insert_party on public.room_chat;
create policy room_chat_insert_party on public.room_chat
  for insert to authenticated
  with check (
    user_id = public.current_user_id()
    and exists (
      select 1 from public.rooms r
      where r.code = room_code and (r.host_id = public.current_user_id() or r.guest_id = public.current_user_id())
    )
  );

-- Intentionally NO insert/update/delete policies on rooms or room_moves for
-- authenticated clients. All room state and move writes go through the
-- server-authoritative Edge Function using the service role, which validates
-- legal moves, turns and clocks. If you add Realtime broadcast, keep it read-only.
-- Room creation/joining for UNRATED casual play may alternatively be granted to
-- authenticated users, but never enable client writes on rooms when rated = true.

-- ---------------------------------------------------------------------
-- 12. Realtime publication (safe to ignore errors if already added)
-- ---------------------------------------------------------------------
do $$
begin
  begin
    alter publication supabase_realtime add table public.messages;
  exception when duplicate_object then null; when undefined_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.notifications;
  exception when duplicate_object then null; when undefined_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.rooms;
  exception when duplicate_object then null; when undefined_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.room_moves;
  exception when duplicate_object then null; when undefined_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.room_chat;
  exception when duplicate_object then null; when undefined_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.friendships;
  exception when duplicate_object then null; when undefined_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.challenges;
  exception when duplicate_object then null; when undefined_object then null;
  end;
end $$;

-- =====================================================================
-- 13. Notes for the backend implementer
-- =====================================================================
-- * Matchmaking queue, server clocks, rated results, puzzle rating updates,
--   achievement grants and notifications for other users are NOT handled by
--   this schema alone. Build them as Supabase Edge Functions (Deno) and call
--   them from the client with the user's access token. The service-role key
--   stays inside function secrets (never in VITE_ variables or browser code).
--
-- * Server-side online game validation checklist (per move request):
--     1. Load the room row FOR UPDATE.
--     2. Confirm caller is host or guest and room.status = 'playing'.
--     3. Confirm the caller's colour equals active_color and it is their turn in fen.
--     4. Reject if the active clock has expired; finish on time with the correct winner.
--     5. Apply the move with a chess rules library; reject illegal or malformed moves.
--     6. Deduct elapsed time, add increment, switch active_color, set last_move_at.
--     7. Insert room_moves and update rooms in one transaction.
--     8. If the game ended, set result and (only for rated rooms) update player_ratings
--        and rating_history. Never let a client send a result or clock value.
--
-- * Leaderboards: query player_ratings (SELECT is granted to authenticated).
--   Chess categories remain NULL until rated play exists; puzzle ratings start at 1200.
--
-- * Admin: set roles with the service role only, e.g.
--     update public.profiles set role = 'admin' where id = '<clerk-user-id>';
--   and/or put { "app_metadata": { "role": "admin" } } in the JWT via a Clerk
--   session token / Supabase third-party auth claim mapping.
-- =====================================================================
