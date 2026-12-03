-- Podling: social fitness, nutrition and hormone-smart wellness.
-- Run once on a new project, in the Supabase SQL Editor (or with `supabase db push`).
--
-- Map of the data:
--   profiles ─┬─ pod_members ── pods ── babies ── pod_outfits ── outfits
--             ├─ vlogs ─┬─ meal_logs
--             │         └─ workout_logs
--             ├─ recovery_shields, energy_checkins, cycle_periods
--             ├─ coach_plans, grocery_lists ── grocery_items, workout_splits
--             └─ follows, vlog_cheers, vlog_reports       (Arena)
--   Views: pod_week_progress, arena_leaderboard, arena_pod_leaderboard, user_streaks


-- ── Enums ───────────────────────────────────────────────────
do $$ begin
  create type vlog_kind as enum ('meal', 'workout');
  create type vlog_visibility as enum ('pod', 'arena');
  create type ai_status as enum ('pending', 'processing', 'done', 'failed');
  create type pod_kind as enum ('pod', 'squad');          -- squad = a Leader's public crew
  create type baby_stage as enum ('egg', 'sprout', 'kiddo', 'athlete', 'legend');
  create type shield_reason as enum ('flare', 'period', 'sick', 'rest', 'injury');
  create type arena_division as enum ('starter', 'strong', 'elite');
exception when duplicate_object then null; end $$;

-- ── Helpers ─────────────────────────────────────────────────
-- Monday of the week a timestamp falls in, in the user's own time zone.
create or replace function public.week_start(ts timestamptz, tz text default 'UTC')
returns date language sql immutable as $$
  select date_trunc('week', (ts at time zone coalesce(tz, 'UTC')))::date
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ── Profiles ────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9_.]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_url text,
  bio text check (char_length(bio) <= 160),
  timezone text not null default 'America/New_York',
  -- Arena placement: two-letter US state code, division by weekly volume.
  state text check (state ~ '^[A-Z]{2}$'),
  division arena_division not null default 'starter',
  arena_opt_in boolean not null default false,
  -- Leader status is set only by refresh_leaders(), never by the user (see grants below).
  is_leader boolean not null default false,
  leader_since timestamptz,
  -- Health context for the coach. Private: only the user can read these columns' table.
  conditions text[] not null default '{}' check (conditions <@ array['pcos','endometriosis','hypothyroid','pmdd','ibs','diabetes','pregnant','postpartum']),
  diet text not null default 'omnivore' check (diet in ('omnivore','pescatarian','vegetarian','vegan','gluten_free','dairy_free','halal','kosher')),
  allergies text[] not null default '{}',
  dislikes text[] not null default '{}',
  favorite_foods text[] not null default '{}',
  equipment text not null default 'gym' check (equipment in ('gym','home_dumbbells','bodyweight')),
  goal text not null default 'strength' check (goal in ('strength','endurance','fat_loss','muscle','energy','consistency')),
  weekly_workout_goal int not null default 3 check (weekly_workout_goal between 1 and 7),
  weekly_nutrition_goal int not null default 5 check (weekly_nutrition_goal between 1 and 7), -- days hitting protein
  daily_protein_g int not null default 100 check (daily_protein_g between 30 and 300),
  daily_kcal int check (daily_kcal between 1200 and 5000),
  -- Cycle tracking (optional).
  tracks_cycle boolean not null default false,
  cycle_length int not null default 28 check (cycle_length between 18 and 60),
  period_length int not null default 5 check (period_length between 1 and 12),
  shields_per_week int not null default 2 check (shields_per_week between 0 and 4),
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- What other people may see of a profile (no health data).
create or replace view public.public_profiles with (security_invoker = false) as
  select id, handle, display_name, avatar_url, bio, state, division, arena_opt_in, is_leader, leader_since
  from public.profiles;

-- New auth user → starter profile.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare base text := lower(regexp_replace(split_part(new.email, '@', 1), '[^a-z0-9_.]', '', 'gi'));
begin
  if char_length(base) < 3 then base := base || 'pod'; end if;
  insert into public.profiles (id, handle, display_name)
  values (new.id, left(base, 18) || '_' || substr(md5(new.id::text), 1, 5), coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ── Pods & squads ───────────────────────────────────────────
create table if not exists public.pods (
  id uuid primary key default gen_random_uuid(),
  kind pod_kind not null default 'pod',
  name text not null check (char_length(name) between 1 and 40),
  emoji text not null default '🥚',
  invite_code text unique not null default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  leader_id uuid references public.profiles on delete set null,  -- squads only
  description text check (char_length(description) <= 200),
  max_members int not null default 5,
  arena_opt_in boolean not null default false,
  state text check (state ~ '^[A-Z]{2}$'),
  created_by uuid not null references public.profiles on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  check ((kind = 'pod' and max_members between 2 and 5) or (kind = 'squad' and max_members between 2 and 500)),
  check (kind = 'pod' or leader_id is not null)
);

create table if not exists public.pod_members (
  pod_id uuid references public.pods on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (pod_id, user_id)
);
create index if not exists pod_members_user_idx on public.pod_members (user_id);

-- Is the caller in this pod? (security definer so policies can use it without recursion)
create or replace function public.in_pod(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pod_members where pod_id = p and user_id = auth.uid())
$$;
-- Do the caller and this user share a pod?
create or replace function public.shares_pod(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pod_members a join public.pod_members b using (pod_id)
    where a.user_id = auth.uid() and b.user_id = u)
$$;

-- Pods hold 2–5 people; a person is in at most 3 private pods.
create or replace function public.check_pod_capacity() returns trigger language plpgsql set search_path = '' as $$
declare cap int; kind_ public.pod_kind; mine int;
begin
  select max_members, kind into cap, kind_ from public.pods where id = new.pod_id;
  if (select count(*) from public.pod_members where pod_id = new.pod_id) >= cap then
    raise exception 'This pod is full (% members max)', cap using errcode = 'P0001';
  end if;
  if kind_ = 'pod' then
    select count(*) into mine from public.pod_members m join public.pods p on p.id = m.pod_id
      where m.user_id = new.user_id and p.kind = 'pod';
    if mine >= 3 then raise exception 'You can be in up to 3 pods' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
drop trigger if exists pod_capacity on public.pod_members;
create trigger pod_capacity before insert on public.pod_members for each row execute function public.check_pod_capacity();

-- Creating a pod also creates its baby and makes you the owner.
create or replace function public.create_pod(p_name text, p_emoji text default '🥚', p_baby_name text default 'Bean')
returns uuid language plpgsql security definer set search_path = '' as $$
declare pid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into public.pods (name, emoji, created_by) values (p_name, p_emoji, auth.uid()) returning id into pid;
  insert into public.pod_members (pod_id, user_id, role) values (pid, auth.uid(), 'owner');
  insert into public.babies (pod_id, name) values (pid, coalesce(nullif(trim(p_baby_name), ''), 'Bean'));
  return pid;
end $$;

-- Join with a 6-letter invite code.
create or replace function public.join_pod(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare pid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into pid from public.pods where invite_code = upper(trim(p_code)) and kind = 'pod';
  if pid is null then raise exception 'No pod with that code' using errcode = 'P0002'; end if;
  insert into public.pod_members (pod_id, user_id) values (pid, auth.uid()) on conflict do nothing;
  return pid;
end $$;

-- Join a Leader's public squad (no code needed).
create or replace function public.join_squad(p_pod uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.pods where id = p_pod and kind = 'squad') then
    raise exception 'Not a squad' using errcode = 'P0002';
  end if;
  insert into public.pod_members (pod_id, user_id) values (p_pod, auth.uid()) on conflict do nothing;
end $$;

-- ── Gym Baby ────────────────────────────────────────────────
create table if not exists public.outfits (
  id text primary key,                     -- matches an art key in the app and widget
  name text not null,
  slot text not null check (slot in ('head','body','feet','held')),
  unlock_level int not null,
  rarity text not null default 'common' check (rarity in ('common','rare','legendary'))
);

create table if not exists public.babies (
  pod_id uuid primary key references public.pods on delete cascade,
  name text not null default 'Bean' check (char_length(name) between 1 and 20),
  level int not null default 1,
  xp int not null default 0,                -- toward next level
  total_xp int not null default 0,
  strength int not null default 10 check (strength between 0 and 100),
  health int not null default 80 check (health between 0 and 100),
  mood text not null default 'happy' check (mood in ('ecstatic','happy','okay','sleepy','sad','shielded')),
  stage baby_stage not null default 'egg',
  streak_weeks int not null default 0,
  best_streak_weeks int not null default 0,
  equipped jsonb not null default '{}'::jsonb,  -- {"head": "sweatband", "body": "pink-tank"}
  last_settled_week date,
  updated_at timestamptz not null default now()
);
create trigger babies_touch before update on public.babies for each row execute function public.touch_updated_at();

create table if not exists public.pod_outfits (
  pod_id uuid references public.pods on delete cascade,
  outfit_id text references public.outfits on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (pod_id, outfit_id)
);

-- Members may only change what the baby wears (and its name); growth comes from check-ins.
create or replace function public.dress_baby(p_pod uuid, p_slot text, p_outfit text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.in_pod(p_pod) then raise exception 'Not your pod'; end if;
  if p_outfit is not null and not exists (
    select 1 from public.pod_outfits po join public.outfits o on o.id = po.outfit_id
    where po.pod_id = p_pod and po.outfit_id = p_outfit and o.slot = p_slot) then
    raise exception 'That outfit is still locked';
  end if;
  update public.babies set equipped = case when p_outfit is null then equipped - p_slot
    else jsonb_set(equipped, array[p_slot], to_jsonb(p_outfit)) end
  where pod_id = p_pod;
end $$;

-- ── Mini-vlogs (5–8 s) ──────────────────────────────────────
create table if not exists public.vlogs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  pod_id uuid references public.pods on delete set null,
  kind vlog_kind not null,
  video_path text not null,                 -- storage: vlogs/{user_id}/{id}.mp4
  thumb_path text,
  duration_s numeric(4,2) not null check (duration_s between 4.5 and 8.5),
  caption text check (char_length(caption) <= 140),
  visibility vlog_visibility not null default 'pod',
  ai_status ai_status not null default 'pending',
  ai_error text,
  arena_points int not null default 0,      -- set by triggers; what the leaderboard sums
  cheers int not null default 0,
  hidden boolean not null default false,    -- moderation
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists vlogs_user_idx on public.vlogs (user_id, recorded_at desc);
create index if not exists vlogs_pod_idx on public.vlogs (pod_id, recorded_at desc);
create index if not exists vlogs_arena_idx on public.vlogs (recorded_at desc) where visibility = 'arena' and not hidden;

-- ── Logs (filled by the AI from a vlog, or typed in by hand) ──
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  vlog_id uuid unique references public.vlogs on delete cascade,
  eaten_at timestamptz not null default now(),
  meal text not null default 'snack' check (meal in ('breakfast','lunch','dinner','snack')),
  title text not null check (char_length(title) <= 80),
  items jsonb not null default '[]'::jsonb,   -- [{name, portion, kcal, protein_g}]
  kcal int not null check (kcal between 0 and 4000),
  protein_g numeric(5,1) not null check (protein_g between 0 and 300),
  carbs_g numeric(5,1),
  fat_g numeric(5,1),
  fiber_g numeric(5,1),
  anti_inflammatory int check (anti_inflammatory between 1 and 5),
  confidence numeric(3,2) check (confidence between 0 and 1),
  source text not null default 'ai' check (source in ('ai','manual','recipe')),
  edited boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists meal_logs_user_idx on public.meal_logs (user_id, eaten_at desc);

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  vlog_id uuid unique references public.vlogs on delete cascade,
  done_at timestamptz not null default now(),
  title text not null check (char_length(title) <= 80),
  category text not null check (category in ('strength','cardio','hiit','pilates','yoga','walk','sport','mobility','other')),
  minutes int not null check (minutes between 1 and 300),
  intensity int not null default 3 check (intensity between 1 and 5),
  exercises jsonb not null default '[]'::jsonb,  -- [{name, sets, reps, weight_lb}]
  est_kcal int,
  confidence numeric(3,2),
  source text not null default 'ai' check (source in ('ai','manual','plan')),
  edited boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists workout_logs_user_idx on public.workout_logs (user_id, done_at desc);

-- ── Body & cycle ────────────────────────────────────────────
create table if not exists public.cycle_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  started_on date not null,
  ended_on date,
  unique (user_id, started_on),
  check (ended_on is null or ended_on >= started_on)
);

create table if not exists public.energy_checkins (
  user_id uuid references public.profiles on delete cascade default auth.uid(),
  day date not null default current_date,
  energy int not null check (energy between 1 and 5),
  symptoms text[] not null default '{}',     -- cramps, bloating, fatigue, pain, headache, mood, acne, insomnia
  flare boolean not null default false,
  note text check (char_length(note) <= 280),
  primary key (user_id, day)
);

-- A Recovery Shield marks a rest day that still counts: the baby is protected and streaks hold.
create table if not exists public.recovery_shields (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  day date not null default current_date,
  reason shield_reason not null,
  note text check (char_length(note) <= 140),
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create or replace function public.check_shield_budget() returns trigger language plpgsql set search_path = '' as $$
declare used int; allowed int;
begin
  select shields_per_week into allowed from public.profiles where id = new.user_id;
  -- Flares and periods don't spend the weekly budget: those are never your fault.
  if new.reason in ('flare','period') then return new; end if;
  select count(*) into used from public.recovery_shields
    where user_id = new.user_id and reason not in ('flare','period')
      and date_trunc('week', day) = date_trunc('week', new.day);
  if used >= allowed then raise exception 'No shields left this week' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists shield_budget on public.recovery_shields;
create trigger shield_budget before insert on public.recovery_shields for each row execute function public.check_shield_budget();

-- ── AI coach ────────────────────────────────────────────────
create table if not exists public.coach_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  day date not null,
  cycle_phase text check (cycle_phase in ('menstrual','follicular','ovulatory','luteal','unknown')),
  energy int,
  workout jsonb not null,      -- {title, focus, minutes, intensity, blocks:[{name, sets, reps, rest_s, swap}], why}
  meals jsonb not null,        -- [{meal, title, kcal, protein_g, ingredients[], steps[], anti_inflammatory}]
  note text,
  model text,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create table if not exists public.workout_splits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade default auth.uid(),
  title text not null check (char_length(title) <= 60),
  description text check (char_length(description) <= 280),
  days jsonb not null,         -- [{day: 'Mon', focus, exercises:[{name, sets, reps}]}]
  is_public boolean not null default false,
  cloned_from uuid references public.workout_splits on delete set null,
  clone_count int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.grocery_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade default auth.uid(),
  title text not null default 'This week' check (char_length(title) <= 60),
  week_of date,
  is_public boolean not null default false,
  cloned_from uuid references public.grocery_lists on delete set null,
  clone_count int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.grocery_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.grocery_lists on delete cascade,
  name text not null check (char_length(name) <= 80),
  qty text check (char_length(qty) <= 30),
  aisle text not null default 'other' check (aisle in ('produce','protein','dairy','grains','pantry','frozen','snacks','drinks','other')),
  why text check (char_length(why) <= 80),    -- "omega-3s for inflammation"
  checked boolean not null default false,
  position int not null default 0
);
create index if not exists grocery_items_list_idx on public.grocery_items (list_id, position);

-- One-click clone of a public split or grocery cart.
create or replace function public.clone_split(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nid uuid;
begin
  insert into public.workout_splits (owner_id, title, description, days, cloned_from)
    select auth.uid(), title, description, days, id from public.workout_splits where id = p_id and is_public
    returning id into nid;
  if nid is null then raise exception 'That split is not public' using errcode = 'P0002'; end if;
  update public.workout_splits set clone_count = clone_count + 1 where id = p_id;
  return nid;
end $$;

create or replace function public.clone_grocery_list(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nid uuid;
begin
  insert into public.grocery_lists (owner_id, title, week_of, cloned_from)
    select auth.uid(), title, current_date, id from public.grocery_lists where id = p_id and is_public
    returning id into nid;
  if nid is null then raise exception 'That cart is not public' using errcode = 'P0002'; end if;
  insert into public.grocery_items (list_id, name, qty, aisle, why, position)
    select nid, name, qty, aisle, why, position from public.grocery_items where list_id = p_id;
  update public.grocery_lists set clone_count = clone_count + 1 where id = p_id;
  return nid;
end $$;

-- ── Arena: follows, cheers, reports ─────────────────────────
create table if not exists public.follows (
  follower_id uuid references public.profiles on delete cascade default auth.uid(),
  leader_id uuid references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, leader_id),
  check (follower_id <> leader_id)
);
create table if not exists public.vlog_cheers (
  vlog_id uuid references public.vlogs on delete cascade,
  user_id uuid references public.profiles on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (vlog_id, user_id)
);
create table if not exists public.vlog_reports (
  vlog_id uuid references public.vlogs on delete cascade,
  reporter_id uuid references public.profiles on delete cascade default auth.uid(),
  reason text not null check (reason in ('not_real','unsafe','harassment','nudity','spam','other')),
  created_at timestamptz not null default now(),
  primary key (vlog_id, reporter_id)
);

create or replace function public.count_cheers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.vlogs set cheers = (select count(*) from public.vlog_cheers where vlog_id = coalesce(new.vlog_id, old.vlog_id))
    where id = coalesce(new.vlog_id, old.vlog_id);
  return null;
end $$;
drop trigger if exists cheers_count on public.vlog_cheers;
create trigger cheers_count after insert or delete on public.vlog_cheers for each row execute function public.count_cheers();

-- Three reports hide an Arena vlog until a moderator looks.
create or replace function public.auto_hide() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.vlog_reports where vlog_id = new.vlog_id) >= 3 then
    update public.vlogs set hidden = true where id = new.vlog_id;
  end if;
  return null;
end $$;
drop trigger if exists reports_hide on public.vlog_reports;
create trigger reports_hide after insert on public.vlog_reports for each row execute function public.auto_hide();

-- ── Scoring: check-ins feed the baby and the Arena ─────────
-- Points: workout 10 + 2/10 min (max 20), meal 5 (+3 if it hit 25 g protein). Only AI-verified
-- vlogs score in the Arena; hand-typed logs still feed the baby.
create or replace function public.score_log() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pts int; pid uuid; vis public.vlog_visibility;
begin
  if tg_table_name = 'workout_logs' then
    pts := 10 + least(20, (new.minutes / 10) * 2);
  else
    pts := 5 + case when new.protein_g >= 25 then 3 else 0 end;
  end if;
  if new.vlog_id is not null then
    update public.vlogs set arena_points = pts, ai_status = 'done' where id = new.vlog_id
      returning pod_id, visibility into pid, vis;
  end if;
  -- Feed every private pod the user belongs to.
  update public.babies b set
      total_xp = total_xp + pts,
      xp = case when xp + pts >= level * 120 then xp + pts - level * 120 else xp + pts end,
      level = case when xp + pts >= level * 120 then level + 1 else level end,
      strength = least(100, strength + case when tg_table_name = 'workout_logs' then 2 else 0 end),
      health = least(100, health + 1)
    from public.pod_members m join public.pods p on p.id = m.pod_id
    where m.user_id = new.user_id and b.pod_id = m.pod_id and p.kind = 'pod';
  return new;
end $$;
drop trigger if exists score_workout on public.workout_logs;
create trigger score_workout after insert on public.workout_logs for each row execute function public.score_log();
drop trigger if exists score_meal on public.meal_logs;
create trigger score_meal after insert on public.meal_logs for each row execute function public.score_log();

-- Level → stage, and new outfits, whenever a baby levels up.
create or replace function public.grow_baby() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.level <> old.level then
    new.stage := case when new.level >= 20 then 'legend' when new.level >= 12 then 'athlete'
      when new.level >= 6 then 'kiddo' when new.level >= 2 then 'sprout' else 'egg' end;
    insert into public.pod_outfits (pod_id, outfit_id)
      select new.pod_id, id from public.outfits where unlock_level <= new.level on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists baby_grows on public.babies;
create trigger baby_grows before update on public.babies for each row execute function public.grow_baby();

-- Live progress for this week: each member's workouts, protein days and shields.
create or replace view public.pod_week_progress with (security_invoker = false) as
with wk as (select date_trunc('week', now())::date as start)
select m.pod_id, m.user_id, pr.display_name, pr.avatar_url,
  pr.weekly_workout_goal as workout_goal, pr.weekly_nutrition_goal as nutrition_goal,
  (select count(*) from public.workout_logs w, wk where w.user_id = m.user_id and w.done_at >= wk.start)::int as workouts,
  (select count(*) from (
     select date_trunc('day', eaten_at) d from public.meal_logs l, wk
     where l.user_id = m.user_id and l.eaten_at >= wk.start
     group by 1 having sum(protein_g) >= pr.daily_protein_g) x)::int as protein_days,
  (select count(*) from public.recovery_shields s, wk where s.user_id = m.user_id and s.day >= wk.start)::int as shields
from public.pod_members m join public.profiles pr on pr.id = m.user_id
where public.in_pod(m.pod_id);  -- only your own pods (the view reads past RLS to show podmates' counts)
grant select on public.pod_week_progress to authenticated;

-- Run every Monday ~00:10 UTC (pg_cron below). A member's week counts as met when
-- workouts + shields ≥ workout goal and protein days + shields ≥ nutrition goal.
-- Shields fill missed days, so a flare-up week never starves the baby or breaks the streak.
create or replace function public.settle_week(p_week date default (date_trunc('week', now()) - interval '7 days')::date)
returns void language plpgsql security definer set search_path = '' as $$
declare r record; met boolean; shielded boolean;
begin
  for r in select b.pod_id from public.babies b join public.pods p on p.id = b.pod_id
           where p.kind = 'pod' and (b.last_settled_week is null or b.last_settled_week < p_week) loop
    select bool_and(
        (select count(*) from public.workout_logs w where w.user_id = m.user_id and w.done_at >= p_week and w.done_at < p_week + 7)
        + (select count(*) from public.recovery_shields s where s.user_id = m.user_id and s.day >= p_week and s.day < p_week + 7)
          >= pr.weekly_workout_goal
        and
        (select count(*) from (select date_trunc('day', eaten_at) from public.meal_logs l
            where l.user_id = m.user_id and l.eaten_at >= p_week and l.eaten_at < p_week + 7
            group by 1 having sum(protein_g) >= pr.daily_protein_g) x)
        + (select count(*) from public.recovery_shields s where s.user_id = m.user_id and s.day >= p_week and s.day < p_week + 7)
          >= pr.weekly_nutrition_goal),
      bool_or(exists (select 1 from public.recovery_shields s where s.user_id = m.user_id and s.day >= p_week and s.day < p_week + 7))
    into met, shielded
    from public.pod_members m join public.profiles pr on pr.id = m.user_id where m.pod_id = r.pod_id;

    update public.babies set
      streak_weeks = case when met then streak_weeks + 1 else 0 end,
      best_streak_weeks = greatest(best_streak_weeks, case when met then streak_weeks + 1 else 0 end),
      health = case when met then least(100, health + 15) else greatest(10, health - 20) end,
      xp = xp + case when met then 60 + 10 * least(streak_weeks, 10) else 0 end,
      total_xp = total_xp + case when met then 60 + 10 * least(streak_weeks, 10) else 0 end,
      mood = case when met and shielded then 'shielded' when met then 'ecstatic' else 'sad' end,
      last_settled_week = p_week
    where pod_id = r.pod_id;
    -- Bank leftover xp into levels (the grow_baby trigger handles stage and outfits).
    loop
      update public.babies set level = level + 1, xp = xp - level * 120 where pod_id = r.pod_id and xp >= level * 120;
      exit when not found;
    end loop;
  end loop;
end $$;

-- ── Arena leaderboards ──────────────────────────────────────
-- This week's points per opted-in person, ranked within state + division.
create or replace view public.arena_leaderboard with (security_invoker = false) as
select p.id as user_id, p.handle, p.display_name, p.avatar_url, p.state, p.division, p.is_leader,
  sum(v.arena_points)::int as points, count(*)::int as vlogs,
  rank() over (partition by p.state, p.division order by sum(v.arena_points) desc) as state_rank,
  rank() over (partition by p.division order by sum(v.arena_points) desc) as national_rank
from public.vlogs v join public.profiles p on p.id = v.user_id
where v.visibility = 'arena' and not v.hidden and v.ai_status = 'done'
  and p.arena_opt_in and p.state is not null
  and v.recorded_at >= date_trunc('week', now())
group by p.id;

create or replace view public.arena_pod_leaderboard with (security_invoker = false) as
select pd.id as pod_id, pd.name, pd.emoji, pd.state, b.level, b.stage, b.streak_weeks,
  sum(v.arena_points)::int as points,
  rank() over (partition by pd.state order by sum(v.arena_points) desc) as state_rank
from public.pods pd join public.babies b on b.pod_id = pd.id
join public.vlogs v on v.pod_id = pd.id
where pd.arena_opt_in and pd.state is not null and v.visibility = 'arena' and not v.hidden
  and v.ai_status = 'done' and v.recorded_at >= date_trunc('week', now())
group by pd.id, b.level, b.stage, b.streak_weeks;

-- Divisions by recent volume; Leaders = top 3 in their state + division over the last 4 weeks
-- with at least 12 verified vlogs. Runs weekly (pg_cron below).
create or replace function public.refresh_leaders() returns void
language plpgsql security definer set search_path = '' as $$
begin
  with vol as (
    select user_id, count(*) filter (where kind = 'workout') as workouts
    from public.vlogs where ai_status = 'done' and recorded_at >= now() - interval '28 days' group by user_id)
  update public.profiles p set division = case when v.workouts >= 20 then 'elite'::public.arena_division
      when v.workouts >= 10 then 'strong'::public.arena_division else 'starter'::public.arena_division end
  from vol v where v.user_id = p.id;

  with pts as (
    select p.id, p.state, p.division, sum(v.arena_points) as points, count(*) as n,
      rank() over (partition by p.state, p.division order by sum(v.arena_points) desc) as rk
    from public.vlogs v join public.profiles p on p.id = v.user_id
    where v.visibility = 'arena' and not v.hidden and v.ai_status = 'done' and p.arena_opt_in
      and p.state is not null and v.recorded_at >= now() - interval '28 days'
    group by p.id)
  update public.profiles p set
    is_leader = coalesce(t.rk <= 3 and t.n >= 12, false),
    leader_since = case when coalesce(t.rk <= 3 and t.n >= 12, false) then coalesce(p.leader_since, now()) else null end
  from public.profiles p2 left join pts t on t.id = p2.id
  where p.id = p2.id;
end $$;

-- A Leader can open one public squad.
create or replace function public.open_squad(p_name text, p_description text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare pid uuid; st text;
begin
  select state into st from public.profiles where id = auth.uid() and is_leader;
  if not found then raise exception 'Only verified Leaders can open a squad' using errcode = 'P0001'; end if;
  insert into public.pods (kind, name, emoji, leader_id, description, max_members, arena_opt_in, state, created_by)
    values ('squad', p_name, '👑', auth.uid(), p_description, 500, true, st, auth.uid()) returning id into pid;
  insert into public.pod_members (pod_id, user_id, role) values (pid, auth.uid(), 'owner');
  insert into public.babies (pod_id, name) values (pid, p_name);
  return pid;
end $$;

-- Current daily check-in streak (a shield day keeps it alive).
create or replace view public.user_streaks with (security_invoker = true) as
with days as (
  select user_id, recorded_at::date as d from public.vlogs
  union select user_id, day from public.recovery_shields),
grp as (select user_id, d, d - (row_number() over (partition by user_id order by d))::int as g from (select distinct user_id, d from days) x)
select user_id, count(*)::int as current_streak
from grp
where g = (select g from grp g2 where g2.user_id = grp.user_id and g2.d >= current_date - 1 order by d desc limit 1)
group by user_id;

-- ── Seed: outfits ───────────────────────────────────────────
insert into public.outfits (id, name, slot, unlock_level, rarity) values
  ('sweatband', 'Pink sweatband', 'head', 2, 'common'),
  ('scrunchie', 'Silk scrunchie', 'head', 3, 'common'),
  ('sports-bra', 'Butter sports bra', 'body', 4, 'common'),
  ('mini-dumbbell', 'Tiny dumbbell', 'held', 5, 'common'),
  ('pilates-socks', 'Grip socks', 'feet', 6, 'common'),
  ('matcha', 'Matcha latte', 'held', 8, 'rare'),
  ('track-jacket', 'Retro track jacket', 'body', 10, 'rare'),
  ('crown', 'Gold crown', 'head', 15, 'legendary'),
  ('cape', 'Champion cape', 'body', 20, 'legendary')
on conflict (id) do update set name = excluded.name, slot = excluded.slot, unlock_level = excluded.unlock_level, rarity = excluded.rarity;

-- ── Row-level security ──────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.pods enable row level security;
alter table public.pod_members enable row level security;
alter table public.babies enable row level security;
alter table public.outfits enable row level security;
alter table public.pod_outfits enable row level security;
alter table public.vlogs enable row level security;
alter table public.meal_logs enable row level security;
alter table public.workout_logs enable row level security;
alter table public.cycle_periods enable row level security;
alter table public.energy_checkins enable row level security;
alter table public.recovery_shields enable row level security;
alter table public.coach_plans enable row level security;
alter table public.workout_splits enable row level security;
alter table public.grocery_lists enable row level security;
alter table public.grocery_items enable row level security;
alter table public.follows enable row level security;
alter table public.vlog_cheers enable row level security;
alter table public.vlog_reports enable row level security;

-- profiles: the full row (health data included) is yours alone; others use public_profiles.
create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated using (id = (select auth.uid()));
-- Users can't promote themselves to Leader or pick their own division.
revoke update on public.profiles from authenticated, anon;
grant update (handle, display_name, avatar_url, bio, timezone, state, arena_opt_in, conditions, diet, allergies,
  dislikes, favorite_foods, equipment, goal, weekly_workout_goal, weekly_nutrition_goal, daily_protein_g, daily_kcal,
  tracks_cycle, cycle_length, period_length, shields_per_week, onboarded) on public.profiles to authenticated;
grant select on public.public_profiles to authenticated;

-- pods
create policy "see my pods and squads" on public.pods for select to authenticated
  using (kind = 'squad' or public.in_pod(id) or arena_opt_in);
create policy "owners edit pod" on public.pods for update to authenticated
  using (exists (select 1 from public.pod_members where pod_id = id and user_id = (select auth.uid()) and role = 'owner'));
revoke update on public.pods from authenticated;
grant update (name, emoji, description, arena_opt_in, state) on public.pods to authenticated;
-- (Pods are created through create_pod / open_squad, so there is no insert policy.)

create policy "see podmates" on public.pod_members for select to authenticated using (public.in_pod(pod_id));
create policy "leave a pod" on public.pod_members for delete to authenticated using (user_id = (select auth.uid()));

create policy "see my babies" on public.babies for select to authenticated
  using (public.in_pod(pod_id) or exists (select 1 from public.pods p where p.id = pod_id and (p.arena_opt_in or p.kind = 'squad')));
create policy "rename baby" on public.babies for update to authenticated using (public.in_pod(pod_id));
revoke update on public.babies from authenticated;
grant update (name) on public.babies to authenticated;

create policy "outfit catalog" on public.outfits for select to authenticated using (true);
create policy "see pod outfits" on public.pod_outfits for select to authenticated using (public.in_pod(pod_id));

-- vlogs: yours, your pod's, and anything launched to the Arena.
create policy "see vlogs" on public.vlogs for select to authenticated using (
  user_id = (select auth.uid())
  or (pod_id is not null and public.in_pod(pod_id))
  or (visibility = 'arena' and not hidden));
create policy "post own vlogs" on public.vlogs for insert to authenticated with check (
  user_id = (select auth.uid()) and (pod_id is null or public.in_pod(pod_id))
  and video_path like (select auth.uid())::text || '/%');
create policy "edit own vlogs" on public.vlogs for update to authenticated using (user_id = (select auth.uid()));
create policy "delete own vlogs" on public.vlogs for delete to authenticated using (user_id = (select auth.uid()));
revoke update on public.vlogs from authenticated;
grant update (caption, visibility, pod_id) on public.vlogs to authenticated;  -- points and AI status are server-only

-- Logs: yours; podmates may read (that's what makes the pod accountable).
create policy "see meals" on public.meal_logs for select to authenticated using (user_id = (select auth.uid()) or public.shares_pod(user_id));
create policy "own meals" on public.meal_logs for insert to authenticated with check (user_id = (select auth.uid()) and vlog_id is null);
create policy "edit meals" on public.meal_logs for update to authenticated using (user_id = (select auth.uid()));
create policy "delete meals" on public.meal_logs for delete to authenticated using (user_id = (select auth.uid()));
create policy "see workouts" on public.workout_logs for select to authenticated using (user_id = (select auth.uid()) or public.shares_pod(user_id));
create policy "own workouts" on public.workout_logs for insert to authenticated with check (user_id = (select auth.uid()) and vlog_id is null);
create policy "edit workouts" on public.workout_logs for update to authenticated using (user_id = (select auth.uid()));
create policy "delete workouts" on public.workout_logs for delete to authenticated using (user_id = (select auth.uid()));
-- (AI-made logs with a vlog_id are inserted by the analyze-vlog function with the service role.)

-- Health data never leaves its owner, except shields (podmates see the baby was protected, not why).
create policy "own cycle" on public.cycle_periods for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own energy" on public.energy_checkins for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own plans" on public.coach_plans for select to authenticated using (user_id = (select auth.uid()));
create policy "own shields" on public.recovery_shields for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create or replace view public.pod_shields with (security_invoker = false) as
  select s.user_id, s.day from public.recovery_shields s where public.shares_pod(s.user_id);
grant select on public.pod_shields to authenticated;

create policy "see splits" on public.workout_splits for select to authenticated using (is_public or owner_id = (select auth.uid()));
create policy "own splits" on public.workout_splits for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "edit splits" on public.workout_splits for update to authenticated using (owner_id = (select auth.uid()));
create policy "delete splits" on public.workout_splits for delete to authenticated using (owner_id = (select auth.uid()));

create policy "see lists" on public.grocery_lists for select to authenticated using (is_public or owner_id = (select auth.uid()));
create policy "own lists" on public.grocery_lists for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "edit lists" on public.grocery_lists for update to authenticated using (owner_id = (select auth.uid()));
create policy "delete lists" on public.grocery_lists for delete to authenticated using (owner_id = (select auth.uid()));
create policy "see items" on public.grocery_items for select to authenticated using (exists (
  select 1 from public.grocery_lists l where l.id = list_id and (l.is_public or l.owner_id = (select auth.uid()))));
create policy "edit items" on public.grocery_items for all to authenticated using (exists (
  select 1 from public.grocery_lists l where l.id = list_id and l.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.grocery_lists l where l.id = list_id and l.owner_id = (select auth.uid())));

create policy "see follows" on public.follows for select to authenticated using (true);
create policy "follow leaders" on public.follows for insert to authenticated with check (
  follower_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = leader_id and p.is_leader));
create policy "unfollow" on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

create policy "see cheers" on public.vlog_cheers for select to authenticated using (true);
create policy "cheer" on public.vlog_cheers for insert to authenticated with check (user_id = (select auth.uid()));
create policy "uncheer" on public.vlog_cheers for delete to authenticated using (user_id = (select auth.uid()));
create policy "report" on public.vlog_reports for insert to authenticated with check (reporter_id = (select auth.uid()));

grant select on public.arena_leaderboard, public.arena_pod_leaderboard to authenticated;

-- RPCs callable by signed-in users only.
revoke execute on function public.create_pod, public.join_pod, public.join_squad, public.dress_baby,
  public.clone_split, public.clone_grocery_list, public.open_squad from anon, public;
grant execute on function public.create_pod, public.join_pod, public.join_squad, public.dress_baby,
  public.clone_split, public.clone_grocery_list, public.open_squad to authenticated;
revoke execute on function public.settle_week, public.refresh_leaders from anon, authenticated, public;

-- ── Storage: private bucket for vlogs and their frames ─────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vlogs', 'vlogs', false, 26214400, array['video/mp4','video/quicktime','image/jpeg'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "upload own vlogs" on storage.objects for insert to authenticated
  with check (bucket_id = 'vlogs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own vlogs" on storage.objects for delete to authenticated
  using (bucket_id = 'vlogs' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Read a file if you could read its vlog row (frames share the vlog's id as their folder prefix).
create policy "read visible vlogs" on storage.objects for select to authenticated
  using (bucket_id = 'vlogs' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.vlogs v where v.video_path = name or v.thumb_path = name)));

-- ── Scheduled jobs (enable the pg_cron extension in Database → Extensions first) ──
-- select cron.schedule('settle-week', '10 0 * * 1', $$select public.settle_week()$$);
-- select cron.schedule('refresh-leaders', '30 0 * * 1', $$select public.refresh_leaders()$$);
