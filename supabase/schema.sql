-- ════════════════════════════════════════════════════════════════════════════
-- Tabyl — Supabase schema (run once in the SQL editor; safe to re-run).
--
-- Model: a parent owns one child; the child has voice clips and one active tag.
-- A finder never logs in: every public action goes through a SECURITY DEFINER
-- function that is authorised by an unguessable token (tag token / helper link),
-- and returns only the fields that screen may show. Tables themselves are closed
-- to the anon role.
--
-- No surname, address, school, phone number, diagnosis or permanent photo is
-- stored anywhere. The only photo is the temporary "today" photo of a search,
-- deleted when the search closes.
--
-- Realtime: each write sends a broadcast "ping" on the topics that changed
-- (incident:<id>, child:<id>, tag:<token>, helper:<token>); clients refetch.
-- ════════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── tables ──────────────────────────────────────────────────────────────────

create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null default '' check (char_length(display_name) <= 60),
  lang          text not null default 'kk' check (lang in ('kk', 'ru')),
  created_at    timestamptz not null default now()
);

create table if not exists public.children (
  id                uuid primary key default gen_random_uuid(),
  parent_id         uuid not null unique references auth.users (id) on delete cascade,
  first_name        text not null check (char_length(first_name) between 1 and 40),
  age               int  not null check (age between 2 and 17),
  speaks            text not null check (speaks in ('no', 'few_words', 'yes')),
  responds_to_name  text not null check (responds_to_name in ('yes', 'no', 'sometimes')),
  fears             text[] not null default '{}',
  calms             text[] not null default '{}',
  attractions       text[] not null default '{}',
  notes_for_finder_kk text not null default '' check (char_length(notes_for_finder_kk) <= 280),
  notes_for_finder_ru text not null default '' check (char_length(notes_for_finder_ru) <= 280),
  created_at        timestamptz not null default now()
);

-- migration: one bilingual note → one note per language (older projects keep their text as the Kazakh note)
alter table public.children add column if not exists notes_for_finder_kk text not null default '' check (char_length(notes_for_finder_kk) <= 280);
alter table public.children add column if not exists notes_for_finder_ru text not null default '' check (char_length(notes_for_finder_ru) <= 280);
do $mig$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'children' and column_name = 'notes_for_finder') then
    update public.children set notes_for_finder_kk = left(notes_for_finder, 280) where notes_for_finder_kk = '';
    alter table public.children drop column notes_for_finder;
  end if;
end $mig$;

create table if not exists public.voice_clips (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references public.children (id) on delete cascade,
  label         text not null default '' check (char_length(label) <= 120),
  storage_path  text not null,
  duration_s    int  not null default 0 check (duration_s between 0 and 60),
  placeholder   boolean not null default false,
  created_at    timestamptz not null default now()
);
create index if not exists voice_clips_child on public.voice_clips (child_id);

create table if not exists public.tags (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references public.children (id) on delete cascade,
  public_token  text not null unique check (public_token ~ '^[0-9A-Za-z]{22}$'),
  short_code    text unique check (short_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  revoked_at    timestamptz
);
alter table public.tags add column if not exists short_code text unique check (short_code ~ '^[A-HJ-NP-Z2-9]{6}$');
create index if not exists tags_child on public.tags (child_id);
-- at most one active tag per child
create unique index if not exists tags_one_active on public.tags (child_id) where active;

create table if not exists public.scans (
  id                uuid primary key default gen_random_uuid(),
  tag_id            uuid not null references public.tags (id) on delete cascade,
  created_at        timestamptz not null default now(),
  lat               double precision,
  lng               double precision,
  accuracy_m        int,
  user_agent_short  text not null default ''
);
create index if not exists scans_tag_time on public.scans (tag_id, created_at desc);

create table if not exists public.incidents (
  id                 uuid primary key default gen_random_uuid(),
  child_id           uuid not null references public.children (id) on delete cascade,
  status             text not null check (status in ('finder_contact', 'lost', 'found', 'closed')),
  started_at         timestamptz not null default now(),
  closed_at          timestamptz,
  last_seen_lat      double precision,
  last_seen_lng      double precision,
  last_seen_text     text not null default '',
  last_seen_at       timestamptz,
  clothing_today     text not null default '',
  temp_photo_path    text,
  finder_lat         double precision,
  finder_lng         double precision,
  finder_accuracy_m  int,
  finder_place_text  text not null default '',
  finder_contact_at  timestamptz,
  parent_replied_at  timestamptz,
  escalate102        boolean not null default false,
  voice_requested_at timestamptz,
  lost_at            timestamptz,
  found_at           timestamptz,
  summary            jsonb
);
create index if not exists incidents_child_time on public.incidents (child_id, started_at desc);
-- at most one open incident per child
create unique index if not exists incidents_one_open on public.incidents (child_id) where status in ('finder_contact', 'lost');

create table if not exists public.helpers (
  id            uuid primary key default gen_random_uuid(),
  incident_id   uuid not null references public.incidents (id) on delete cascade,
  name          text not null default '' check (char_length(name) <= 40),
  sector_index  int  not null check (sector_index between 0 and 5),
  link_token    text not null unique check (link_token ~ '^[0-9A-Za-z]{22}$'),
  status        text not null default 'invited' check (status in ('invited', 'searching', 'checked')),
  joined_at     timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists helpers_incident on public.helpers (incident_id);

create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  seq          bigint generated always as identity,
  incident_id  uuid not null references public.incidents (id) on delete cascade,
  sender       text not null check (sender in ('parent', 'finder', 'helper', 'system')),
  helper_id    uuid references public.helpers (id) on delete set null,
  body         text not null check (char_length(body) <= 600),
  kind         text not null default 'text' check (kind in ('text', 'location', 'voice_played', 'card')),
  created_at   timestamptz not null default clock_timestamp()
);
create index if not exists messages_incident_seq on public.messages (incident_id, seq);

-- ── row level security: parents read their own rows; nobody else reads tables ─

alter table public.profiles    enable row level security;
alter table public.children    enable row level security;
alter table public.voice_clips enable row level security;
alter table public.tags        enable row level security;
alter table public.scans       enable row level security;
alter table public.incidents   enable row level security;
alter table public.helpers     enable row level security;
alter table public.messages    enable row level security;

create or replace function public.tabyl_is_my_child(p_child uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.children c where c.id = p_child and c.parent_id = auth.uid());
$$;

create or replace function public.tabyl_is_my_incident(p_incident uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.incidents i join public.children c on c.id = i.child_id
    where i.id = p_incident and c.parent_id = auth.uid());
$$;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "own child" on public.children;
create policy "own child" on public.children for select to authenticated using (parent_id = auth.uid());

drop policy if exists "own clips" on public.voice_clips;
create policy "own clips" on public.voice_clips for select to authenticated using (public.tabyl_is_my_child(child_id));

drop policy if exists "own tags" on public.tags;
create policy "own tags" on public.tags for select to authenticated using (public.tabyl_is_my_child(child_id));

drop policy if exists "own scans" on public.scans;
create policy "own scans" on public.scans for select to authenticated
  using (exists (select 1 from public.tags t where t.id = tag_id and public.tabyl_is_my_child(t.child_id)));

drop policy if exists "own incidents" on public.incidents;
create policy "own incidents" on public.incidents for select to authenticated using (public.tabyl_is_my_child(child_id));

drop policy if exists "own helpers" on public.helpers;
create policy "own helpers" on public.helpers for select to authenticated using (public.tabyl_is_my_incident(incident_id));

drop policy if exists "own messages" on public.messages;
create policy "own messages" on public.messages for select to authenticated using (public.tabyl_is_my_incident(incident_id));

-- Writes only through the functions below.
revoke all on public.profiles, public.children, public.voice_clips, public.tags, public.scans,
  public.incidents, public.helpers, public.messages from anon, authenticated;
grant select on public.profiles, public.children, public.voice_clips, public.tags, public.scans,
  public.incidents, public.helpers, public.messages to authenticated;
grant update (display_name, lang) on public.profiles to authenticated;

-- ── profile row for every new account ───────────────────────────────────────

create or replace function public.tabyl_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists tabyl_on_auth_user_created on auth.users;
create trigger tabyl_on_auth_user_created after insert on auth.users
  for each row execute function public.tabyl_handle_new_user();

-- ── internal helpers ────────────────────────────────────────────────────────

-- 22 URL-safe characters from a uniform 62-symbol alphabet (no name, no id inside)
-- 6-symbol backup code: 32-letter alphabet without 0/O/1/I (256 % 32 = 0, so no bias), unique
create or replace function public.tabyl_code()
returns text language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out text;
  bytes bytea;
  i int;
begin
  loop
    out := '';
    bytes := gen_random_bytes(6);
    for i in 0 .. 5 loop
      out := out || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.tags where short_code = out);
  end loop;
  return out;
end $$;

create or replace function public.tabyl_token()
returns text language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  out text := '';
  b int;
  bytes bytea;
  i int;
begin
  while char_length(out) < 22 loop
    bytes := gen_random_bytes(32);
    for i in 0 .. 31 loop
      b := get_byte(bytes, i);
      if b < 248 then                -- rejection sampling: 248 = 4 × 62
        out := out || substr(alphabet, (b % 62) + 1, 1);
        exit when char_length(out) = 22;
      end if;
    end loop;
  end loop;
  return out;
end $$;

-- Broadcast a "ping" so subscribed clients refetch. Never fails the transaction.
create or replace function public.tabyl_ping(p_topics text[])
returns void language plpgsql security definer set search_path = public as $$
declare t text;
begin
  foreach t in array coalesce(p_topics, '{}') loop
    begin
      perform realtime.send(jsonb_build_object('topic', t), 'ping', t, false);
    exception when others then
      null; -- realtime unavailable: clients still poll every few seconds
    end;
  end loop;
end $$;

create or replace function public.tabyl_incident_topics(p_incident uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select array['incident:' || i.id::text, 'child:' || i.child_id::text]
    || coalesce((select array_agg('tag:' || t.public_token) from public.tags t where t.child_id = i.child_id), '{}')
    || coalesce((select array_agg('helper:' || h.link_token) from public.helpers h where h.incident_id = i.id), '{}')
  from public.incidents i where i.id = p_incident;
$$;

create or replace function public.tabyl_child_topics(p_child uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select array['child:' || p_child::text]
    || coalesce((select array_agg('tag:' || t.public_token) from public.tags t where t.child_id = p_child), '{}');
$$;

create or replace function public.tabyl_msg(p_incident uuid, p_sender text, p_body text, p_kind text default 'text', p_helper uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.messages (incident_id, sender, body, kind, helper_id)
  values (p_incident, p_sender, left(p_body, 600), p_kind, p_helper);
$$;

create or replace function public.tabyl_sys(p_key text, p_params jsonb default null)
returns text language sql immutable as $$
  select case when p_params is null then 'sys:' || p_key else 'sys:' || p_key || '|' || p_params::text end;
$$;

create or replace function public.tabyl_require_user()
returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  return auth.uid();
end $$;

create or replace function public.tabyl_my_incident(p_incident uuid)
returns public.incidents language plpgsql security definer set search_path = public as $$
declare inc public.incidents;
begin
  perform public.tabyl_require_user();
  select i.* into inc from public.incidents i join public.children c on c.id = i.child_id
   where i.id = p_incident and c.parent_id = auth.uid() for update of i;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  return inc;
end $$;

create or replace function public.tabyl_active_incident(p_child uuid)
returns public.incidents language sql stable security definer set search_path = public as $$
  select * from public.incidents where child_id = p_child and status in ('finder_contact', 'lost')
  order by started_at desc limit 1;
$$;

-- escalate102: idempotent; a parent reply stops it unless forced (demo fast-forward)
create or replace function public.tabyl_escalate(p_incident uuid, p_force boolean)
returns void language plpgsql security definer set search_path = public as $$
declare inc public.incidents;
begin
  select * into inc from public.incidents where id = p_incident for update;
  if not found or inc.escalate102 or inc.status not in ('finder_contact', 'lost') then return; end if;
  if not p_force and inc.parent_replied_at is not null then return; end if;
  update public.incidents
     set escalate102 = true,
         finder_contact_at = coalesce(finder_contact_at, now() - interval '180 seconds')
   where id = p_incident;
  perform public.tabyl_msg(p_incident, 'system', 'sys:escalated');
end $$;

-- found → closed, with cleanup: helper links stop working (status check), photo path
-- removed (the client deletes the object), summary written for the history.
create or replace function public.tabyl_close(p_incident uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  inc public.incidents;
  n_scans int;
  n_helpers int;
  old_photo text;
begin
  select * into inc from public.incidents where id = p_incident for update;
  old_photo := inc.temp_photo_path;
  select count(*) into n_scans from public.scans s join public.tags t on t.id = s.tag_id
   where t.child_id = inc.child_id and s.created_at >= inc.started_at;
  select count(*) into n_helpers from public.helpers where incident_id = p_incident and joined_at is not null;
  update public.incidents
     set status = 'closed', found_at = now(), closed_at = now(), temp_photo_path = null,
         summary = jsonb_build_object(
           'duration_min', greatest(1, round(extract(epoch from now() - inc.started_at) / 60)::int),
           'scans', n_scans, 'helpers', n_helpers, 'outcome', 'found')
   where id = p_incident;
  perform public.tabyl_msg(p_incident, 'system', 'sys:found');
  perform public.tabyl_msg(p_incident, 'system', 'sys:closed');
  return old_photo;
end $$;

create or replace function public.tabyl_clip_json(c public.voice_clips)
returns jsonb language sql stable as $$
  select jsonb_build_object('id', c.id, 'label', c.label, 'storage_path', c.storage_path,
                            'duration_s', c.duration_s, 'placeholder', c.placeholder);
$$;

create or replace function public.tabyl_thread_json(p_incident uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'incident_id', i.id, 'status', i.status,
    'finder_contact_at', i.finder_contact_at, 'parent_replied_at', i.parent_replied_at,
    'escalate102', i.escalate102, 'voice_requested_at', i.voice_requested_at,
    -- once closed, the finder no longer sees the conversation; helpers' lines are never shown here
    'messages', case when i.status = 'closed' then '[]'::jsonb else coalesce((
      select jsonb_agg(to_jsonb(m) - 'seq' order by m.seq) from public.messages m
       where m.incident_id = i.id and m.sender <> 'helper'), '[]'::jsonb) end)
  from public.incidents i where i.id = p_incident;
$$;

-- ── parent functions (logged in) ────────────────────────────────────────────

create or replace function public.save_child(p jsonb)
returns public.children language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.tabyl_require_user();
  c public.children;
  arr_fears text[] := (select coalesce(array_agg(x), '{}') from (select left(jsonb_array_elements_text(coalesce(p -> 'fears', '[]')), 60) x limit 12) s);
  arr_calms text[] := (select coalesce(array_agg(x), '{}') from (select left(jsonb_array_elements_text(coalesce(p -> 'calms', '[]')), 60) x limit 12) s);
  arr_attr  text[] := (select coalesce(array_agg(x), '{}') from (select left(jsonb_array_elements_text(coalesce(p -> 'attractions', '[]')), 60) x limit 12) s);
  fname text := left(split_part(btrim(coalesce(p ->> 'first_name', '')), ' ', 1), 40);
begin
  if fname = '' then raise exception 'invalid_state'; end if;
  insert into public.children as ch (parent_id, first_name, age, speaks, responds_to_name, fears, calms, attractions, notes_for_finder_kk, notes_for_finder_ru)
  values (uid, fname, greatest(2, least(17, round(coalesce((p ->> 'age')::numeric, 7))::int)),
          p ->> 'speaks', p ->> 'responds_to_name', arr_fears, arr_calms, arr_attr,
          left(coalesce(p ->> 'notes_for_finder_kk', ''), 280), left(coalesce(p ->> 'notes_for_finder_ru', ''), 280))
  on conflict (parent_id) do update set
    first_name = excluded.first_name, age = excluded.age, speaks = excluded.speaks,
    responds_to_name = excluded.responds_to_name, fears = excluded.fears, calms = excluded.calms,
    attractions = excluded.attractions, notes_for_finder_kk = excluded.notes_for_finder_kk,
    notes_for_finder_ru = excluded.notes_for_finder_ru
  returning * into c;
  if not exists (select 1 from public.tags where child_id = c.id and active) then
    insert into public.tags (child_id, public_token, short_code) values (c.id, public.tabyl_token(), public.tabyl_code());
  end if;
  perform public.tabyl_ping(public.tabyl_child_topics(c.id));
  return c;
end $$;

create or replace function public.add_voice_clip(p_child uuid, p_label text, p_path text, p_duration int)
returns public.voice_clips language plpgsql security definer set search_path = public as $$
declare v public.voice_clips;
begin
  perform public.tabyl_require_user();
  if not public.tabyl_is_my_child(p_child) then raise exception 'forbidden' using errcode = '42501'; end if;
  -- the object must live in this child's folder of the private "voice" bucket
  if split_part(p_path, '/', 1) <> p_child::text then raise exception 'forbidden' using errcode = '42501'; end if;
  if (select count(*) from public.voice_clips where child_id = p_child) >= 8 then raise exception 'storage_full'; end if;
  insert into public.voice_clips (child_id, label, storage_path, duration_s)
  values (p_child, left(btrim(coalesce(p_label, '')), 120), p_path, greatest(0, least(60, coalesce(p_duration, 0))))
  returning * into v;
  perform public.tabyl_ping(public.tabyl_child_topics(p_child));
  return v;
end $$;

-- returns the storage path so the client can delete the object
create or replace function public.delete_voice_clip(p_clip uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v public.voice_clips;
begin
  perform public.tabyl_require_user();
  delete from public.voice_clips where id = p_clip and public.tabyl_is_my_child(child_id) returning * into v;
  if v.id is null then return null; end if;
  perform public.tabyl_ping(public.tabyl_child_topics(v.child_id));
  return case when v.storage_path like 'demo:%' then null else v.storage_path end;
end $$;

create or replace function public.rotate_tag(p_child uuid)
returns public.tags language plpgsql security definer set search_path = public as $$
declare
  t public.tags;
  old_topics text[];
begin
  perform public.tabyl_require_user();
  if not public.tabyl_is_my_child(p_child) then raise exception 'forbidden' using errcode = '42501'; end if;
  old_topics := public.tabyl_child_topics(p_child);
  update public.tags set active = false, revoked_at = now() where child_id = p_child and active;
  insert into public.tags (child_id, public_token, short_code) values (p_child, public.tabyl_token(), public.tabyl_code()) returning * into t;
  perform public.tabyl_ping(old_topics || ('tag:' || t.public_token));
  return t;
end $$;

create or replace function public.clear_history(p_child uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.tabyl_require_user();
  if not public.tabyl_is_my_child(p_child) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.scans s using public.tags t where t.id = s.tag_id and t.child_id = p_child;
  delete from public.incidents where child_id = p_child and status = 'closed';
  perform public.tabyl_ping(array['child:' || p_child::text]);
end $$;

-- Deletes the child, clips, tags, scans and every incident. The account itself stays,
-- so the parent can start again; Supabase Auth → Users removes it completely.
-- Returns the storage paths the client must delete (voice + temp photos).
create or replace function public.delete_all_data()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.tabyl_require_user();
  ch public.children;
  topics text[];
  paths jsonb;
begin
  select * into ch from public.children where parent_id = uid;
  if not found then return jsonb_build_object('voice', '[]'::jsonb, 'photos', '[]'::jsonb); end if;
  topics := public.tabyl_child_topics(ch.id) || array['auth']
    || coalesce((select array_agg('incident:' || id::text) from public.incidents where child_id = ch.id), '{}');
  paths := jsonb_build_object(
    'voice', coalesce((select jsonb_agg(storage_path) from public.voice_clips where child_id = ch.id and storage_path not like 'demo:%'), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(temp_photo_path) from public.incidents where child_id = ch.id and temp_photo_path is not null), '[]'::jsonb));
  delete from public.children where id = ch.id; -- cascades to clips, tags, scans, incidents, helpers, messages
  perform public.tabyl_ping(topics);
  return paths;
end $$;

create or replace function public.send_parent_message(p_incident uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare inc public.incidents := public.tabyl_my_incident(p_incident);
begin
  if inc.status not in ('finder_contact', 'lost') then raise exception 'invalid_state'; end if;
  perform public.tabyl_msg(inc.id, 'parent', left(coalesce(p_body, ''), 500));
  update public.incidents set parent_replied_at = now() where id = inc.id;
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
end $$;

create or replace function public.request_voice(p_incident uuid)
returns void language plpgsql security definer set search_path = public as $$
declare inc public.incidents := public.tabyl_my_incident(p_incident);
begin
  update public.incidents set voice_requested_at = now(), parent_replied_at = coalesce(parent_replied_at, now()) where id = inc.id;
  perform public.tabyl_msg(inc.id, 'system', 'sys:voice_requested');
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
end $$;

create or replace function public.start_lost(p_child uuid)
returns public.incidents language plpgsql security definer set search_path = public as $$
declare inc public.incidents;
begin
  perform public.tabyl_require_user();
  if not public.tabyl_is_my_child(p_child) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into inc from public.incidents where child_id = p_child and status in ('finder_contact', 'lost') for update;
  if not found then
    insert into public.incidents (child_id, status, lost_at, last_seen_at) values (p_child, 'lost', now(), now()) returning * into inc;
    perform public.tabyl_msg(inc.id, 'system', 'sys:lost');
  elsif inc.status <> 'lost' then
    update public.incidents set status = 'lost', lost_at = now(), last_seen_at = coalesce(last_seen_at, now())
     where id = inc.id returning * into inc;
    perform public.tabyl_msg(inc.id, 'system', 'sys:lost');
  end if;
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
  return inc;
end $$;

-- p_photo: 'keep' | 'set' (p_photo_path = new object) | 'remove'. Returns the
-- updated incident and the replaced photo path, which the client deletes.
create or replace function public.update_lost(
  p_incident uuid, p_lat double precision, p_lng double precision, p_text text,
  p_minutes_ago int, p_clothing text, p_photo text default 'keep', p_photo_path text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  inc public.incidents := public.tabyl_my_incident(p_incident);
  old_photo text := null;
begin
  if inc.status <> 'lost' then raise exception 'invalid_state'; end if;
  if p_photo = 'set' then
    if split_part(coalesce(p_photo_path, ''), '/', 1) <> inc.id::text then raise exception 'forbidden' using errcode = '42501'; end if;
    old_photo := inc.temp_photo_path;
    inc.temp_photo_path := p_photo_path;
  elsif p_photo = 'remove' then
    old_photo := inc.temp_photo_path;
    inc.temp_photo_path := null;
  end if;
  update public.incidents set
    last_seen_lat = p_lat, last_seen_lng = p_lng, last_seen_text = left(coalesce(p_text, ''), 200),
    last_seen_at = now() - make_interval(mins => greatest(0, least(600, coalesce(p_minutes_ago, 0)))),
    clothing_today = left(coalesce(p_clothing, ''), 200), temp_photo_path = inc.temp_photo_path
  where id = inc.id returning * into inc;
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
  return jsonb_build_object('incident', to_jsonb(inc), 'old_photo', old_photo);
end $$;

create or replace function public.mark_found(p_incident uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  inc public.incidents := public.tabyl_my_incident(p_incident);
  old_photo text;
begin
  if inc.status not in ('finder_contact', 'lost') then raise exception 'invalid_state'; end if;
  old_photo := public.tabyl_close(inc.id);
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
  select * into inc from public.incidents where id = p_incident;
  return jsonb_build_object('incident', to_jsonb(inc), 'old_photo', old_photo);
end $$;

-- assigns the first free sector in priority order (sectors with water first), then round-robin
create or replace function public.invite_helper(p_incident uuid, p_priority int[] default array[0,1,2,3,4,5])
returns public.helpers language plpgsql security definer set search_path = public as $$
declare
  inc public.incidents := public.tabyl_my_incident(p_incident);
  prio int[] := coalesce(nullif(p_priority, '{}'), array[0,1,2,3,4,5]);
  taken int[];
  sector int;
  h public.helpers;
begin
  if inc.status <> 'lost' then raise exception 'invalid_state'; end if;
  if (select count(*) from public.helpers where incident_id = inc.id) >= 30 then raise exception 'storage_full'; end if;
  select coalesce(array_agg(sector_index), '{}') into taken from public.helpers where incident_id = inc.id;
  select s into sector from unnest(prio) with ordinality u(s, o) where s between 0 and 5 and not (s = any(taken)) order by o limit 1;
  if sector is null then sector := prio[(cardinality(taken) % cardinality(prio)) + 1]; end if;
  insert into public.helpers (incident_id, sector_index, link_token) values (inc.id, sector, public.tabyl_token()) returning * into h;
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
  return h;
end $$;

create or replace function public.escalate(p_incident uuid)
returns void language plpgsql security definer set search_path = public as $$
declare inc public.incidents := public.tabyl_my_incident(p_incident);
begin
  perform public.tabyl_escalate(inc.id, true);
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
end $$;

-- ── public functions: finder (authorised by the tag token) ──────────────────

-- backup code typed on the landing → the public token of an ACTIVE tag, nothing else
create or replace function public.tag_by_code(p_code text)
returns text language sql stable security definer set search_path = public as $$
  select public_token from public.tags
  where active and short_code = upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'))
  limit 1;
$$;

-- tags created before the backup code existed get one
update public.tags set short_code = public.tabyl_code() where short_code is null;

create or replace function public.get_public_tag(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t public.tags;
  c public.children;
begin
  select * into t from public.tags where public_token = p_token;
  if not found then return null; end if;
  select * into c from public.children where id = t.child_id;
  if not t.active or c.id is null then
    return jsonb_build_object('active', false, 'first_name', '', 'age', 0, 'speaks', 'no', 'responds_to_name', 'no',
      'fears', '[]'::jsonb, 'calms', '[]'::jsonb, 'attractions', '[]'::jsonb, 'notes_for_finder_kk', '', 'notes_for_finder_ru', '',
      'voice_clips', '[]'::jsonb, 'incident_active', false);
  end if;
  -- exactly the fields the finder page may show: no surname, address, school, phone or diagnosis exist at all
  return jsonb_build_object(
    'active', true, 'first_name', c.first_name, 'age', c.age, 'speaks', c.speaks,
    'responds_to_name', c.responds_to_name, 'fears', to_jsonb(c.fears), 'calms', to_jsonb(c.calms),
    'attractions', to_jsonb(c.attractions),
    'notes_for_finder_kk', c.notes_for_finder_kk, 'notes_for_finder_ru', c.notes_for_finder_ru,
    'voice_clips', coalesce((select jsonb_agg(public.tabyl_clip_json(v) order by v.created_at) from public.voice_clips v where v.child_id = c.id), '[]'::jsonb),
    'incident_active', exists (select 1 from public.incidents i where i.child_id = c.id and i.status in ('finder_contact', 'lost')));
end $$;

create or replace function public.tabyl_active_tag(p_token text)
returns public.tags language plpgsql stable security definer set search_path = public as $$
declare t public.tags;
begin
  select * into t from public.tags where public_token = p_token and active;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  return t;
end $$;

create or replace function public.log_scan(p_token text, p_lat double precision, p_lng double precision, p_acc int, p_ua text)
returns void language plpgsql security definer set search_path = public as $$
declare t public.tags := public.tabyl_active_tag(p_token);
begin
  -- flood guard: a tag cannot log more than 30 scans in 10 minutes
  if (select count(*) from public.scans where tag_id = t.id and created_at > now() - interval '10 minutes') >= 30 then return; end if;
  insert into public.scans (tag_id, lat, lng, accuracy_m, user_agent_short)
  values (t.id, p_lat, p_lng, p_acc, left(coalesce(p_ua, ''), 60));
  perform public.tabyl_ping(array['child:' || t.child_id::text, 'tag:' || t.public_token]);
end $$;

create or replace function public.finder_notify(p_token text, p_lat double precision, p_lng double precision, p_acc int, p_place text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.tags := public.tabyl_active_tag(p_token);
  inc public.incidents;
  first boolean;
  loc jsonb;
begin
  select * into inc from public.incidents where child_id = t.child_id and status in ('finder_contact', 'lost') for update;
  if not found then
    insert into public.incidents (child_id, status) values (t.child_id, 'finder_contact') returning * into inc;
  end if;
  if (select count(*) from public.messages where incident_id = inc.id and sender = 'finder' and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'invalid_state';
  end if;
  first := inc.finder_contact_at is null;
  update public.incidents set
    finder_lat = coalesce(p_lat, finder_lat), finder_lng = coalesce(p_lng, finder_lng),
    finder_accuracy_m = case when p_lat is null then finder_accuracy_m else p_acc end,
    finder_place_text = case when coalesce(p_place, '') <> '' then left(p_place, 200) else finder_place_text end,
    finder_contact_at = coalesce(finder_contact_at, now())
  where id = inc.id;
  if first then perform public.tabyl_msg(inc.id, 'system', 'sys:finder_notified'); end if;
  loc := case when p_lat is not null
    then jsonb_strip_nulls(jsonb_build_object('lat', p_lat, 'lng', p_lng, 'acc', p_acc, 'text', nullif(left(coalesce(p_place, ''), 200), '')))
    else jsonb_build_object('text', left(coalesce(p_place, ''), 200)) end;
  perform public.tabyl_msg(inc.id, 'finder', loc::text, 'location');
  -- attach the location to this device's latest scan so History shows where it happened
  if p_lat is not null then
    update public.scans set lat = p_lat, lng = p_lng, accuracy_m = p_acc
     where id = (select id from public.scans where tag_id = t.id and lat is null and created_at > now() - interval '30 minutes'
                 order by created_at desc limit 1);
  end if;
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
  return public.tabyl_thread_json(inc.id);
end $$;

create or replace function public.get_finder_thread(p_token text, p_incident uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.tabyl_thread_json(i.id)
  from public.incidents i join public.tags t on t.child_id = i.child_id
  where t.public_token = p_token and i.id = p_incident;
$$;

create or replace function public.finder_send(p_token text, p_incident uuid, p_body text, p_kind text default 'text')
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.tags := public.tabyl_active_tag(p_token);
  inc public.incidents;
begin
  select * into inc from public.incidents where id = p_incident and child_id = t.child_id;
  if not found or inc.status = 'closed' then raise exception 'invalid_state'; end if;
  if p_kind not in ('text', 'location', 'voice_played') then raise exception 'invalid_state'; end if;
  if (select count(*) from public.messages where incident_id = inc.id and sender = 'finder' and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'invalid_state';
  end if;
  perform public.tabyl_msg(inc.id, 'finder', left(coalesce(p_body, ''), 500), p_kind);
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
end $$;

create or replace function public.finder_escalate(p_token text, p_incident uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.tags := public.tabyl_active_tag(p_token);
  inc public.incidents;
begin
  select * into inc from public.incidents where id = p_incident and child_id = t.child_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  -- only after the 3-minute window: a finder cannot raise the alarm early
  if inc.finder_contact_at is null or inc.finder_contact_at > now() - interval '170 seconds' then return; end if;
  perform public.tabyl_escalate(inc.id, false);
  perform public.tabyl_ping(public.tabyl_incident_topics(inc.id));
end $$;

-- ── public functions: helper (authorised by the helper link token) ──────────

create or replace function public.get_helper_view(p_link text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  h public.helpers;
  inc public.incidents;
  c public.children;
begin
  select * into h from public.helpers where link_token = p_link;
  if not found then return null; end if;
  select * into inc from public.incidents where id = h.incident_id;
  if inc.id is null or inc.status in ('found', 'closed') then return jsonb_build_object('closed', true); end if;
  select * into c from public.children where id = inc.child_id;
  if c.id is null then return jsonb_build_object('closed', true); end if;
  return jsonb_build_object(
    'closed', false,
    'helper', jsonb_build_object('id', h.id, 'name', h.name, 'sector_index', h.sector_index, 'status', h.status),
    'child', jsonb_build_object('first_name', c.first_name, 'age', c.age, 'speaks', c.speaks,
                                'responds_to_name', c.responds_to_name, 'attractions', to_jsonb(c.attractions)),
    'clothing_today', inc.clothing_today,
    'last_seen', case when inc.last_seen_lat is not null and inc.last_seen_lng is not null then
      jsonb_build_object('lat', inc.last_seen_lat, 'lng', inc.last_seen_lng, 'text', inc.last_seen_text, 'at', inc.last_seen_at) end,
    'temp_photo_path', inc.temp_photo_path,
    'voice_clips', coalesce((select jsonb_agg(public.tabyl_clip_json(v) order by v.created_at) from public.voice_clips v where v.child_id = c.id), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) - 'seq' order by m.seq) from public.messages m
       where m.incident_id = inc.id and (m.sender in ('parent', 'system') or (m.sender = 'helper' and m.helper_id = h.id))), '[]'::jsonb));
end $$;

create or replace function public.tabyl_helper(p_link text)
returns public.helpers language plpgsql security definer set search_path = public as $$
declare h public.helpers;
begin
  select hl.* into h from public.helpers hl join public.incidents i on i.id = hl.incident_id
   where hl.link_token = p_link for update of hl;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if (select status from public.incidents where id = h.incident_id) <> 'lost' then raise exception 'invalid_state'; end if;
  return h;
end $$;

create or replace function public.helper_join(p_link text, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.helpers := public.tabyl_helper(p_link);
  nm text := left(btrim(coalesce(p_name, '')), 40);
begin
  update public.helpers set name = nm, status = case when status = 'invited' then 'searching' else status end,
         joined_at = coalesce(joined_at, now()) where id = h.id;
  if h.joined_at is null then
    perform public.tabyl_msg(h.incident_id, 'system', public.tabyl_sys('helper_joined', jsonb_build_object('name', nm, 'sector', h.sector_index + 1)));
  end if;
  perform public.tabyl_ping(public.tabyl_incident_topics(h.incident_id));
end $$;

create or replace function public.helper_set_status(p_link text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare h public.helpers := public.tabyl_helper(p_link);
begin
  if p_status not in ('invited', 'searching', 'checked') then raise exception 'invalid_state'; end if;
  if h.status <> p_status and p_status = 'checked' then
    perform public.tabyl_msg(h.incident_id, 'system', public.tabyl_sys('helper_checked', jsonb_build_object('name', h.name, 'sector', h.sector_index + 1)));
  end if;
  update public.helpers set status = p_status where id = h.id;
  perform public.tabyl_ping(public.tabyl_incident_topics(h.incident_id));
end $$;

create or replace function public.helper_found(p_link text, p_lat double precision, p_lng double precision, p_acc int)
returns void language plpgsql security definer set search_path = public as $$
declare h public.helpers := public.tabyl_helper(p_link);
begin
  perform public.tabyl_msg(h.incident_id, 'system', public.tabyl_sys('helper_found', jsonb_build_object('name', h.name)));
  if p_lat is not null and p_lng is not null then
    perform public.tabyl_msg(h.incident_id, 'helper', jsonb_build_object('lat', p_lat, 'lng', p_lng, 'acc', p_acc)::text, 'location', h.id);
  end if;
  perform public.tabyl_ping(public.tabyl_incident_topics(h.incident_id));
end $$;

create or replace function public.helper_send(p_link text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare h public.helpers := public.tabyl_helper(p_link);
begin
  if (select count(*) from public.messages where helper_id = h.id and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'invalid_state';
  end if;
  perform public.tabyl_msg(h.incident_id, 'helper', left(coalesce(p_body, ''), 500), 'text', h.id);
  perform public.tabyl_ping(public.tabyl_incident_topics(h.incident_id));
end $$;

-- ── demo family (fictional: Айгерім + Айсұлтан, fixed demo tag) ─────────────

create or replace function public.reset_demo()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  demo_parent uuid;
  demo_child  constant uuid := '00000000-0000-4000-8000-00000000c1c1';
  demo_tag    constant uuid := '00000000-0000-4000-8000-00000000d1d1';
  demo_token  constant text := 'Tb7kQ2xV9pLw4rTz8bNc3a';
  old_topics text[];
begin
  select id into demo_parent from auth.users where lower(email) = 'demo@tabyl.kz' limit 1;
  if demo_parent is null then
    raise exception 'demo account missing: create demo@tabyl.kz (see SUPABASE_SETUP.md)';
  end if;
  -- the demo child id is fixed; if another account somehow owns it, do nothing
  if exists (select 1 from public.children where id = demo_child and parent_id <> demo_parent) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  old_topics := public.tabyl_child_topics(demo_child)
    || coalesce((select array_agg('incident:' || id::text) from public.incidents where child_id = demo_child), '{}')
    || coalesce((select array_agg('helper:' || h.link_token) from public.helpers h join public.incidents i on i.id = h.incident_id where i.child_id = demo_child), '{}');
  insert into public.profiles (id, display_name) values (demo_parent, 'Айгерім')
  on conflict (id) do update set display_name = 'Айгерім';
  delete from public.children where parent_id = demo_parent;
  insert into public.children (id, parent_id, first_name, age, speaks, responds_to_name, fears, calms, attractions, notes_for_finder_kk, notes_for_finder_ru, created_at)
  values (demo_child, demo_parent, 'Айсұлтан', 7, 'no', 'no',
    array['fear_loud', 'fear_touch', 'fear_crowds'],
    array['calm_parent_voice', 'calm_quiet', 'calm_toy_car'],
    array['attr_water', 'attr_cars', 'attr_elevators'],
    'Ол сөйлемейді, бірақ бәрін түсінеді. Қолынан ұстамаңыз, жанында тұрыңыз.',
    'Он не говорит, но всё понимает. Не хватайте за руку, просто будьте рядом.',
    '2026-12-01T09:00:00Z');
  insert into public.tags (id, child_id, public_token, short_code, created_at) values (demo_tag, demo_child, demo_token, 'Q7K2XA', '2026-12-01T09:00:00Z');
  insert into public.voice_clips (id, child_id, label, storage_path, duration_s, placeholder, created_at) values
    ('00000000-0000-4000-8000-000000000010', demo_child, 'Айсұлтан, мама келе жатыр', 'demo:sounds/voice-1.wav', 3, true, '2026-12-01T09:00:00Z'),
    ('00000000-0000-4000-8000-000000000011', demo_child, 'Айсұлтан, мен сені жақсы көремін, тыныш отыр', 'demo:sounds/voice-2.wav', 4, true, '2026-12-01T09:00:01Z');
  perform public.tabyl_ping(old_topics || array['auth', 'child:' || demo_child::text, 'tag:' || demo_token]);
end $$;

-- ── who may call what ───────────────────────────────────────────────────────

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.get_public_tag(text), public.tag_by_code(text), public.log_scan(text, double precision, double precision, int, text),
  public.finder_notify(text, double precision, double precision, int, text),
  public.get_finder_thread(text, uuid), public.finder_send(text, uuid, text, text),
  public.finder_escalate(text, uuid),
  public.get_helper_view(text), public.helper_join(text, text), public.helper_set_status(text, text),
  public.helper_found(text, double precision, double precision, int), public.helper_send(text, text),
  public.reset_demo()
to anon, authenticated;

grant execute on function
  public.save_child(jsonb), public.add_voice_clip(uuid, text, text, int), public.delete_voice_clip(uuid),
  public.rotate_tag(uuid), public.clear_history(uuid), public.delete_all_data(),
  public.send_parent_message(uuid, text), public.request_voice(uuid), public.start_lost(uuid),
  public.update_lost(uuid, double precision, double precision, text, int, text, text, text),
  public.mark_found(uuid), public.invite_helper(uuid, int[]), public.escalate(uuid)
to authenticated;

-- used inside RLS policies (both return false for anon)
grant execute on function public.tabyl_is_my_child(uuid), public.tabyl_is_my_incident(uuid) to anon, authenticated;

-- ── storage ─────────────────────────────────────────────────────────────────
-- voice/<child_id>/<uuid>.<ext>          parent's recorded clips
-- temp-photos/<incident_id>/<uuid>.jpg   today's photo, only while the search is open
--
-- Both buckets serve files by URL but are NOT listable: there is no select policy
-- for anon, so nobody can enumerate paths. A path (two random UUIDs) is revealed
-- only by a token-gated function above — get_public_tag for voice, get_helper_view
-- for the photo. On "Табылды" the parent's app deletes the photo object (mark_found
-- returns its path); "Delete all data" returns every path to delete.
-- Trade-off (DECISIONS.md, M9): someone who already received a URL keeps it until
-- the object is deleted. A signed-URL Edge Function is the upgrade path.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice', 'voice', true, 2097152, array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/aac'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('temp-photos', 'temp-photos', true, 1048576, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.tabyl_folder_uuid(p_name text)
returns uuid language plpgsql immutable as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception when others then
  return null;
end $$;

grant execute on function public.tabyl_folder_uuid(text) to authenticated;

drop policy if exists "tabyl voice read" on storage.objects;
drop policy if exists "tabyl voice own" on storage.objects;
create policy "tabyl voice own" on storage.objects for select to authenticated
  using (bucket_id = 'voice' and public.tabyl_is_my_child(public.tabyl_folder_uuid(name)));

drop policy if exists "tabyl voice write" on storage.objects;
create policy "tabyl voice write" on storage.objects for insert to authenticated
  with check (bucket_id = 'voice' and public.tabyl_is_my_child(public.tabyl_folder_uuid(name)));

drop policy if exists "tabyl voice delete" on storage.objects;
create policy "tabyl voice delete" on storage.objects for delete to authenticated
  using (bucket_id = 'voice' and public.tabyl_is_my_child(public.tabyl_folder_uuid(name)));

drop policy if exists "tabyl photo read" on storage.objects;
drop policy if exists "tabyl photo own" on storage.objects;
create policy "tabyl photo own" on storage.objects for select to authenticated
  using (bucket_id = 'temp-photos' and public.tabyl_is_my_incident(public.tabyl_folder_uuid(name)));

drop policy if exists "tabyl photo write" on storage.objects;
create policy "tabyl photo write" on storage.objects for insert to authenticated
  with check (bucket_id = 'temp-photos' and public.tabyl_is_my_incident(public.tabyl_folder_uuid(name)));

drop policy if exists "tabyl photo delete" on storage.objects;
create policy "tabyl photo delete" on storage.objects for delete to authenticated
  using (bucket_id = 'temp-photos' and public.tabyl_is_my_incident(public.tabyl_folder_uuid(name)));

-- ── demo account (optional) ─────────────────────────────────────────────────
-- Creates demo@tabyl.kz / tabyl-demo-2026 with the fixed demo id, already confirmed,
-- then seeds the demo family. If your Auth version rejects this insert, create the
-- user in Authentication → Users ("Auto confirm") and run:  select public.reset_demo();
-- (see SUPABASE_SETUP.md). Skip this block in a production project.

do $demo$
begin
  if not exists (select 1 from auth.users where id = '00000000-0000-4000-8000-00000000a1a1') then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-00000000a1a1', 'authenticated',
            'authenticated', 'demo@tabyl.kz', extensions.crypt('tabyl-demo-2026', extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', '{"display_name":"Айгерім"}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), '00000000-0000-4000-8000-00000000a1a1', '00000000-0000-4000-8000-00000000a1a1',
            '{"sub":"00000000-0000-4000-8000-00000000a1a1","email":"demo@tabyl.kz","email_verified":true}',
            'email', now(), now(), now());
  end if;
  perform public.reset_demo();
exception when others then
  raise notice 'Tabyl demo account not created (%). Create it by hand — see SUPABASE_SETUP.md.', sqlerrm;
end $demo$;
