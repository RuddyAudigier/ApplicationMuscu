-- =====================================================================
-- MyMuscle — 2026-12-19 : partie coach (première version)
-- =====================================================================
-- Un compte peut coacher d'autres comptes (athlètes). Le coach invite
-- par e-mail ; l'athlète accepte dans l'app (consentement explicite,
-- données de santé comprises) ou refuse. Un athlète a un seul coach à
-- la fois. Chacun peut mettre fin au lien : l'accès est coupé aussitôt.
--
-- Ce que fait ce script :
--   1. Tables coach_links (invitations et liens), coach_athlete_notes
--      (notes privées du coach) et coach_seen (séances « vues »).
--   2. Fonction is_coach_of(owner) : vrai si le compte connecté coache
--      `owner` (lien actif). Les politiques RLS s'appuient dessus.
--   3. Politiques RLS : le coach LIT toutes les lignes de ses athlètes
--      (entraînement, journal, sommeil) et ÉCRIT seulement leur
--      programme (exercices, variantes, muscles, séances). Jamais leur
--      journal, leurs séries (sauf renommage), leur cycle ni leur planning.
--   4. Vue exercises_with_muscles : ajoute la colonne user_id (l'app
--      filtre désormais chaque requête sur le propriétaire des lignes).
--   5. Fonctions d'invitation : coach_invite, coach_cancel_invite,
--      coach_respond, coach_end_link, coach_links_mine.
--   6. delete_my_account() efface aussi les liens, notes et séances vues.
--
-- À jouer APRÈS 2026-12-18_multi_utilisateurs.sql et
-- 2026-12-18_suppression_compte.sql. Rejouable. Aucune donnée supprimée.
-- =====================================================================

begin;

-- 1. Tables ------------------------------------------------------------

create table if not exists public.coach_links (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  invited_email text not null,
  athlete_id uuid references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','active','refused','cancelled','ended','expired')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  consent_at timestamptz,
  ended_at timestamptz,
  ended_by uuid
);
-- Un seul coach actif par athlète ; une seule invitation en attente par coach et par e-mail.
create unique index if not exists coach_links_one_active on public.coach_links (athlete_id) where status = 'active';
create unique index if not exists coach_links_one_pending on public.coach_links (coach_id, lower(invited_email)) where status = 'pending';
create index if not exists coach_links_coach on public.coach_links (coach_id);
create index if not exists coach_links_invited on public.coach_links (lower(invited_email)) where status = 'pending';
-- Aucun accès direct : tout passe par les fonctions ci-dessous.
alter table public.coach_links enable row level security;
revoke all on public.coach_links from anon, authenticated;

create table if not exists public.coach_athlete_notes (
  coach_id uuid not null references auth.users(id) on delete cascade,
  athlete_id uuid not null references auth.users(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (coach_id, athlete_id)
);

create table if not exists public.coach_seen (
  coach_id uuid not null references auth.users(id) on delete cascade,
  athlete_id uuid not null references auth.users(id) on delete cascade,
  session_key text not null,
  seen_at timestamptz not null default now(),
  primary key (coach_id, athlete_id, session_key)
);

-- 2. Lien actif --------------------------------------------------------

create or replace function public.is_coach_of(owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (
    select 1 from public.coach_links
    where coach_id = (select auth.uid()) and athlete_id = owner and status = 'active'
  );
$fn$;
revoke all on function public.is_coach_of(uuid) from public, anon;
grant execute on function public.is_coach_of(uuid) to authenticated;

-- Notes privées et séances vues : au coach seul, et seulement pendant le lien.
do $do$
declare t text;
begin
  foreach t in array array['coach_athlete_notes','coach_seen']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists coach_own on public.%I', t);
    execute format('create policy coach_own on public.%I for all to authenticated '
                   'using (coach_id = (select auth.uid()) and public.is_coach_of(athlete_id)) '
                   'with check (coach_id = (select auth.uid()) and public.is_coach_of(athlete_id))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $do$;

-- 3. Accès du coach aux lignes de ses athlètes --------------------------

do $do$
declare t text;
begin
  -- Lecture : tout (entraînement, journal, sommeil), consentement donné à l'acceptation.
  foreach t in array array['exercises','muscle_groups','exercise_variants','sessions',
                           'session_exercises','performances','coach_notes',
                           'general_advice','cycle_state','week_plan','journal']
  loop
    continue when to_regclass('public.' || t) is null;
    execute format('drop policy if exists coach_read on public.%I', t);
    execute format('create policy coach_read on public.%I for select to authenticated '
                   'using (public.is_coach_of(user_id))', t);
  end loop;

  -- Écriture : le programme seulement.
  foreach t in array array['exercises','muscle_groups','exercise_variants','sessions','session_exercises']
  loop
    continue when to_regclass('public.' || t) is null;
    execute format('drop policy if exists coach_insert on public.%I', t);
    execute format('drop policy if exists coach_update on public.%I', t);
    execute format('drop policy if exists coach_delete on public.%I', t);
    execute format('create policy coach_insert on public.%I for insert to authenticated '
                   'with check (public.is_coach_of(user_id))', t);
    execute format('create policy coach_update on public.%I for update to authenticated '
                   'using (public.is_coach_of(user_id)) with check (public.is_coach_of(user_id))', t);
    execute format('create policy coach_delete on public.%I for delete to authenticated '
                   'using (public.is_coach_of(user_id))', t);
  end loop;

  -- Séries : renommage seulement (séance ou variante renommée par le coach).
  if to_regclass('public.performances') is not null then
    drop policy if exists coach_update on public.performances;
    create policy coach_update on public.performances for update to authenticated
      using (public.is_coach_of(user_id)) with check (public.is_coach_of(user_id));
  end if;
end $do$;

-- 4. Vue des exercices avec leur propriétaire ---------------------------

drop view if exists public.exercises_with_muscles;
create view public.exercises_with_muscles with (security_invoker = true) as
select
  e.id, e.name, e.description, e.is_custom, e.created_at,
  array_remove(array_agg(distinct mg.muscle_group order by mg.muscle_group), null) as muscle_groups,
  e.user_id
from public.exercises e
left join public.muscle_groups mg on mg.exercise_id = e.id
group by e.id, e.name, e.description, e.is_custom, e.created_at, e.user_id;
revoke all on public.exercises_with_muscles from anon;
grant select on public.exercises_with_muscles to authenticated;

-- 5. Invitations et liens ----------------------------------------------
-- Erreurs métier : exception « coach:<code> » (lue par l'app).

create or replace function public.coach_expire_invites()
returns void
language sql
security definer
set search_path = public
as $fn$
  update public.coach_links set status = 'expired', ended_at = now()
  where status = 'pending' and created_at < now() - interval '14 days';
$fn$;
revoke all on function public.coach_expire_invites() from public, anon, authenticated;

create or replace function public.coach_invite(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  me uuid := auth.uid();
  target text := lower(trim(p_email));
  mine text;
begin
  if me is null then raise exception 'Non connecté'; end if;
  if target !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'coach:not_found'; end if;
  select lower(email) into mine from auth.users where id = me;
  if target = mine then raise exception 'coach:self'; end if;
  perform public.coach_expire_invites();
  if (select count(*) from public.coach_links where coach_id = me and status = 'pending') >= 8 then
    raise exception 'coach:too_many';
  end if;
  if exists (select 1 from public.coach_links where coach_id = me and status = 'pending' and lower(invited_email) = target)
     or exists (select 1 from public.coach_links l join auth.users u on u.id = l.athlete_id
                where l.coach_id = me and l.status = 'active' and lower(u.email) = target) then
    raise exception 'coach:already_linked';
  end if;
  -- Même réponse que le compte existe ou non : aucune énumération des comptes.
  insert into public.coach_links (coach_id, invited_email) values (me, target);
end;
$fn$;

create or replace function public.coach_cancel_invite(p_link uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  update public.coach_links set status = 'cancelled', ended_at = now(), ended_by = auth.uid()
  where id = p_link and coach_id = auth.uid() and status = 'pending';
  if not found then raise exception 'coach:not_found'; end if;
end;
$fn$;

create or replace function public.coach_respond(p_link uuid, p_accept boolean, p_consent boolean)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  me uuid := auth.uid();
  mine text;
  link public.coach_links%rowtype;
begin
  if me is null then raise exception 'Non connecté'; end if;
  perform public.coach_expire_invites();
  select lower(email) into mine from auth.users where id = me;
  select * into link from public.coach_links
  where id = p_link and status = 'pending' and lower(invited_email) = mine
  for update;
  if not found then raise exception 'coach:not_found'; end if;
  if not p_accept then
    update public.coach_links set status = 'refused', responded_at = now() where id = p_link;
    return;
  end if;
  if link.coach_id = me then raise exception 'coach:self'; end if;
  if not coalesce(p_consent, false) then raise exception 'coach:consent'; end if;
  if exists (select 1 from public.coach_links where athlete_id = me and status = 'active') then
    raise exception 'coach:already_coached';
  end if;
  update public.coach_links
  set status = 'active', athlete_id = me, responded_at = now(), consent_at = now()
  where id = p_link;
end;
$fn$;

create or replace function public.coach_end_link(p_link uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  link public.coach_links%rowtype;
begin
  update public.coach_links set status = 'ended', ended_at = now(), ended_by = auth.uid()
  where id = p_link and status = 'active' and (coach_id = auth.uid() or athlete_id = auth.uid())
  returning * into link;
  if not found then raise exception 'coach:not_found'; end if;
  -- Accès coupé : les notes privées et les marques « vu » du coach sur cet athlète partent aussi.
  delete from public.coach_athlete_notes where coach_id = link.coach_id and athlete_id = link.athlete_id;
  delete from public.coach_seen where coach_id = link.coach_id and athlete_id = link.athlete_id;
end;
$fn$;

create or replace function public.coach_links_mine()
returns json
language plpgsql
security definer
set search_path = public
as $fn$
declare
  me uuid := auth.uid();
  mine text;
begin
  if me is null then raise exception 'Non connecté'; end if;
  perform public.coach_expire_invites();
  select lower(email) into mine from auth.users where id = me;
  return json_build_object(
    'as_coach', coalesce((
      select json_agg(x order by x.created_at desc) from (
        select l.id, l.status, l.coach_id, l.invited_email, l.athlete_id, l.created_at, l.consent_at,
               coalesce(c.raw_user_meta_data->>'name', '') as coach_name, c.email as coach_email,
               coalesce(a.raw_user_meta_data->>'name', '') as athlete_name
        from public.coach_links l
        join auth.users c on c.id = l.coach_id
        left join auth.users a on a.id = l.athlete_id
        where l.coach_id = me and l.status in ('pending','active')
      ) x), '[]'::json),
    'as_athlete', coalesce((
      select json_agg(x order by x.created_at desc) from (
        select l.id, l.status, l.coach_id, l.invited_email, l.athlete_id, l.created_at, l.consent_at,
               coalesce(c.raw_user_meta_data->>'name', '') as coach_name, c.email as coach_email,
               coalesce(a.raw_user_meta_data->>'name', '') as athlete_name
        from public.coach_links l
        join auth.users c on c.id = l.coach_id
        left join auth.users a on a.id = l.athlete_id
        where (l.athlete_id = me and l.status = 'active')
           or (l.status = 'pending' and lower(l.invited_email) = mine)
      ) x), '[]'::json)
  );
end;
$fn$;

do $do$
declare f text;
begin
  foreach f in array array['coach_invite(text)','coach_cancel_invite(uuid)',
                           'coach_respond(uuid, boolean, boolean)','coach_end_link(uuid)','coach_links_mine()']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $do$;

-- 6. Suppression de compte : liens, notes et séances vues partent aussi ---

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  me uuid := auth.uid();
  mine text;
  t text;
begin
  if me is null then
    raise exception 'Non connecté';
  end if;
  select lower(email) into mine from auth.users where id = me;

  if to_regclass('public.coach_seen') is not null then
    delete from public.coach_seen where coach_id = me or athlete_id = me;
  end if;
  if to_regclass('public.coach_athlete_notes') is not null then
    delete from public.coach_athlete_notes where coach_id = me or athlete_id = me;
  end if;
  if to_regclass('public.coach_links') is not null then
    delete from public.coach_links where coach_id = me or athlete_id = me or lower(invited_email) = mine;
  end if;

  -- Ordre : les séries d'abord (références « restrict » vers exercices et variantes).
  foreach t in array array['performances','coach_notes','session_exercises','sessions',
                           'exercise_variants','muscle_groups','exercises',
                           'general_advice','cycle_state','week_plan','journal']
  loop
    continue when to_regclass('public.' || t) is null;
    execute format('delete from public.%I where user_id = $1', t) using me;
  end loop;

  delete from auth.users where id = me;
end;
$fn$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;

-- Vérification (connecté en coach, avec un athlète actif) :
--   select public.coach_links_mine();
