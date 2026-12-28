-- =============================================================================
-- ECSE E-Week — Supabase Postgres Schema, RLS Policies & RPCs
-- Media files (Scunts proofs + Photo Dump) are stored in Cloudflare R2;
-- Postgres stores object keys, public URLs, and structured metadata.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Schedule Categories & Events
-- -----------------------------------------------------------------------------
create table if not exists event_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) between 1 and 24),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  short_description text not null default '' check (char_length(short_description) <= 120),
  long_description text not null default '',
  access_info text not null default '',
  captain_notes text not null default '',
  location text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  categories text[] not null default '{}',
  -- Accessibility & environment tags ('' = not specified)
  setting text not null default '' check (setting in ('', 'indoor', 'outdoor', 'both')),
  alcohol text not null default '' check (alcohol in ('', 'drinking', 'non_drinking')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists idx_events_starts_at on events (starts_at asc);

-- Migration for databases created before the tags / name-only sign-ups update
-- (safe to re-run; no-ops on a fresh database).
alter table events add column if not exists setting text not null default '';
alter table events add column if not exists alcohol text not null default '';
do $$ begin
  alter table events add constraint events_setting_check
    check (setting in ('', 'indoor', 'outdoor', 'both'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table events add constraint events_alcohol_check
    check (alcohol in ('', 'drinking', 'non_drinking'));
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- 2. Captains (~26) & Event Assignments
-- -----------------------------------------------------------------------------
create table if not exists captains (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  role_label text not null default 'Captain' check (char_length(role_label) <= 60),
  messenger_url text not null check (char_length(trim(messenger_url)) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists idx_captains_name on captains (name asc);

create table if not exists event_captains (
  event_id uuid not null references events(id) on delete cascade,
  captain_id uuid not null references captains(id) on delete cascade,
  primary key (event_id, captain_id)
);

-- -----------------------------------------------------------------------------
-- 3. Zero-Auth Participant Event Sign-Ups (PII: Messenger handles)
-- -----------------------------------------------------------------------------
create table if not exists event_signups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  participant_name text not null check (char_length(trim(participant_name)) between 1 and 80),
  -- Legacy: sign-ups are name-only now; kept so older rows aren't lost.
  messenger_handle text not null default '' check (char_length(messenger_handle) <= 180),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists idx_event_signups_event_created
  on event_signups (event_id, created_at desc);

-- Migration: Messenger handle is no longer collected at sign-up.
alter table event_signups drop constraint if exists event_signups_messenger_handle_check;
alter table event_signups alter column messenger_handle set default '';
do $$ begin
  alter table event_signups add constraint event_signups_messenger_handle_len
    check (char_length(messenger_handle) <= 180);
exception when duplicate_object then null; end $$;

-- Aggregate RPC so public clients see RSVP counts without exposing Messenger handles
create or replace function get_event_signup_counts()
returns table (event_id uuid, signup_count bigint)
language sql
security definer
set search_path = public
as $$
  select e.id as event_id, count(s.id)::bigint as signup_count
  from events e
  left join event_signups s on s.event_id = e.id
  group by e.id;
$$;

grant execute on function get_event_signup_counts() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Ongoing Deliverables & Design Comp Milestones
-- -----------------------------------------------------------------------------
create table if not exists ongoing_deliverables (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 300),
  status text not null default 'in_progress'
    check (status in ('not_started', 'in_progress', 'needs_help', 'submitted', 'complete')),
  due_at timestamptz,
  owner_note text not null default '' check (char_length(owner_note) <= 120),
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists idx_ongoing_deliverables_sort
  on ongoing_deliverables (sort_order asc, due_at asc nulls last);

-- -----------------------------------------------------------------------------
-- 5. Scunts Prompts & Submissions (Multiple submissions per prompt allowed)
-- -----------------------------------------------------------------------------
create table if not exists scunt_sections (
  key text primary key,
  label text not null check (char_length(trim(label)) between 1 and 60),
  prefix text not null unique check (prefix ~ '^[A-Z]{1,3}$'),
  sort_order int not null default 0
);

create table if not exists scunt_tasks (
  id uuid primary key default gen_random_uuid(),
  section_key text not null references scunt_sections(key) on delete cascade,
  text text not null check (char_length(trim(text)) between 1 and 500),
  note text not null default '' check (char_length(note) <= 500),
  points int not null default 50 check (points >= 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_scunt_tasks_section on scunt_tasks (section_key, sort_order asc);

-- media jsonb item shape: { "key": string, "url": string, "kind": "image"|"video", "contentType": string, "size": number }
create table if not exists scunt_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references scunt_tasks(id) on delete set null,
  submitter_name text not null check (char_length(trim(submitter_name)) between 1 and 80),
  caption text not null default '' check (char_length(caption) <= 200),
  media jsonb not null default '[]'::jsonb,
  external_url text not null default '' check (char_length(external_url) <= 500),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'sent_to_coords', 'rejected')),
  points_awarded int not null default 0,
  is_peak boolean not null default false,
  review_comment text not null default '' check (char_length(review_comment) <= 500),
  created_at timestamptz not null default now(),
  check (jsonb_array_length(media) > 0 or char_length(trim(external_url)) > 0)
);
create index if not exists idx_scunt_submissions_created on scunt_submissions (created_at desc);
create index if not exists idx_scunt_submissions_status on scunt_submissions (status, created_at desc);
create index if not exists idx_scunt_submissions_task on scunt_submissions (task_id);

-- -----------------------------------------------------------------------------
-- 6. Public Photo Dump Gallery
-- -----------------------------------------------------------------------------
create table if not exists gallery_photos (
  id uuid primary key default gen_random_uuid(),
  uploader_name text not null check (char_length(trim(uploader_name)) between 1 and 80),
  caption text not null default '' check (char_length(caption) <= 200),
  event_id uuid references events(id) on delete set null,
  storage_key text not null,
  media_url text not null,
  kind text not null check (kind in ('image', 'video')),
  content_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);
create index if not exists idx_gallery_photos_created on gallery_photos (created_at desc);
create index if not exists idx_gallery_photos_event on gallery_photos (event_id);

-- -----------------------------------------------------------------------------
-- 7. Live ECSE Points Tracker & App Settings
-- -----------------------------------------------------------------------------
create table if not exists score_entries (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references events(id) on delete set null,
  source_label text not null check (char_length(trim(source_label)) between 1 and 120),
  points int not null check (points between -10000 and 10000),
  note text not null default '' check (char_length(note) <= 500),
  awarded_at timestamptz not null default now()
);
create index if not exists idx_score_entries_awarded on score_entries (awarded_at asc);

create table if not exists app_settings (
  id text primary key default 'global',
  scunts_closes_at timestamptz,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 8. Row Level Security (RLS)
-- All writes and captain-only reads go through Next.js Route Handlers using
-- SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS).
-- -----------------------------------------------------------------------------
alter table event_categories enable row level security;
alter table events enable row level security;
alter table captains enable row level security;
alter table event_captains enable row level security;
alter table event_signups enable row level security;
alter table ongoing_deliverables enable row level security;
alter table scunt_sections enable row level security;
alter table scunt_tasks enable row level security;
alter table scunt_submissions enable row level security;
alter table gallery_photos enable row level security;
alter table score_entries enable row level security;
alter table app_settings enable row level security;

-- Public read policies (anon + authenticated)
drop policy if exists "Public read event_categories" on event_categories;
create policy "Public read event_categories" on event_categories for select using (true);
drop policy if exists "Public read events" on events;
create policy "Public read events" on events for select using (true);
drop policy if exists "Public read captains" on captains;
create policy "Public read captains" on captains for select using (true);
drop policy if exists "Public read event_captains" on event_captains;
create policy "Public read event_captains" on event_captains for select using (true);
drop policy if exists "Public read ongoing_deliverables" on ongoing_deliverables;
create policy "Public read ongoing_deliverables" on ongoing_deliverables for select using (true);
drop policy if exists "Public read scunt_sections" on scunt_sections;
create policy "Public read scunt_sections" on scunt_sections for select using (true);
drop policy if exists "Public read scunt_tasks" on scunt_tasks;
create policy "Public read scunt_tasks" on scunt_tasks for select using (true);
drop policy if exists "Public read scunt_submissions" on scunt_submissions;
create policy "Public read scunt_submissions" on scunt_submissions for select using (true);
drop policy if exists "Public read gallery_photos" on gallery_photos;
create policy "Public read gallery_photos" on gallery_photos for select using (true);
drop policy if exists "Public read score_entries" on score_entries;
create policy "Public read score_entries" on score_entries for select using (true);
drop policy if exists "Public read app_settings" on app_settings;
create policy "Public read app_settings" on app_settings for select using (true);

-- Explicitly NO anon/authenticated policies on event_signups:
-- Direct client queries against event_signups are blocked so participant
-- Messenger handles stay private to the PIN-gated /captains workspace.
-- Belt-and-braces: also revoke table privileges from the public roles.
revoke all on table event_signups from anon, authenticated;

-- Captain-only columns are hidden from the public API by replacing the
-- table-level SELECT grant with an explicit column list.
revoke select on table events from anon, authenticated;
grant select (id, title, short_description, long_description, access_info,
  location, starts_at, ends_at, categories, setting, alcohol, created_at)
  on table events to anon, authenticated;

revoke select on table scunt_submissions from anon, authenticated;
grant select (id, task_id, submitter_name, caption, media, external_url,
  status, points_awarded, is_peak, created_at)
  on table scunt_submissions to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 9. Default Seed Data (Idempotent)
-- -----------------------------------------------------------------------------
insert into app_settings (id) values ('global') on conflict (id) do nothing;

insert into event_categories (name, color) values
  ('Day Events', '#22c55e'),
  ('Night Events', '#a78bfa'),
  ('Sports', '#2dd4bf'),
  ('Logic/Games', '#60a5fa'),
  ('Rookie', '#f472b6'),
  ('Design Comp', '#d97706'),
  ('Ongoing', '#4ade80')
on conflict (name) do nothing;

-- Migration: retired categories.
delete from event_categories
  where name in ('Administration', 'DTCI', 'Scunts', 'Social', 'Competition');
update events
  set categories = array(
    select c from unnest(categories) with ordinality as t(c, n)
    where c not in ('Administration', 'DTCI', 'Scunts', 'Social', 'Competition')
    order by n
  )
  where categories && array['Administration', 'DTCI', 'Scunts', 'Social', 'Competition'];
update event_categories set color = '#22c55e'
  where name = 'Day Events' and color = '#facc15';

insert into scunt_sections (key, label, prefix, sort_order) values
  ('general', 'General', 'G', 0),
  ('coords', 'Coords & Challenges', 'C', 1),
  ('night', 'Night Events', 'N', 2),
  ('campus', 'Campus & ECSE', 'E', 3)
on conflict (key) do nothing;

insert into ongoing_deliverables (title, description, status, owner_note, sort_order)
select * from (values
  ('Golden Plumber Short Film', 'Filming, editing & final export for closing ceremonies', 'in_progress', 'Shoot slots open all week', 0),
  ('Design Comp Build', 'Mechanical/embedded prototype & CAD package', 'in_progress', 'Check Trottier lab hours', 1),
  ('Scunts Master Checklist', 'Ongoing photo & video challenges across campus', 'in_progress', 'Submit via /scunts', 2)
) as v(title, description, status, owner_note, sort_order)
where not exists (select 1 from ongoing_deliverables);

insert into scunt_tasks (section_key, text, note, points, sort_order)
select * from (values
  ('general', 'Team photo with the ECSE banner in front of the Roddick Gates', '', 50, 0),
  ('general', 'Recreate a famous album cover with at least 4 ECSE students', '', 75, 1),
  ('coords', 'Get an E-Week coord to sign a resistor', 'Photo must show the coord + resistor', 60, 0),
  ('night', 'Film a 10-second hype chant at the night event', 'Video only', 80, 0),
  ('campus', 'Find the oldest oscilloscope in Trottier', 'Bonus if it still works', 100, 0)
) as v(section_key, text, note, points, sort_order)
where not exists (select 1 from scunt_tasks);
