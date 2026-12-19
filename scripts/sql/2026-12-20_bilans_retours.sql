-- =====================================================================
-- MyMuscle — 2026-12-20 : bilan de la semaine et retours du coach
-- =====================================================================
-- 1. weekly_checkins : bilan de la semaine envoyé par l'athlète (une
--    ligne par semaine, réponses en jsonb). L'athlète écrit les siens,
--    son coach les lit pendant le lien.
-- 2. coach_feedback : retour écrit du coach sur une séance entière.
--    Le coach l'écrit pendant le lien ; l'athlète le lit, et le garde
--    après la fin du lien.
-- 3. delete_my_account() efface aussi bilans et retours.
--
-- À jouer APRÈS 2026-12-19_coach.sql. Rejouable. Aucune donnée supprimée.
-- Marqueurs $fn$ / $do$ (pas de $$) : copier-coller sans risque.
-- =====================================================================

begin;

-- 1. Bilans de la semaine -----------------------------------------------

create table if not exists public.weekly_checkins (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null,
  submitted_at timestamptz not null default now(),
  answers jsonb not null default '{}'::jsonb,
  primary key (user_id, week_start)
);
alter table public.weekly_checkins enable row level security;
drop policy if exists own_rows on public.weekly_checkins;
create policy own_rows on public.weekly_checkins for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists coach_read on public.weekly_checkins;
create policy coach_read on public.weekly_checkins for select to authenticated
  using (public.is_coach_of(user_id));
revoke all on public.weekly_checkins from anon;
grant select, insert, update, delete on public.weekly_checkins to authenticated;

-- 2. Retours du coach, par séance ---------------------------------------

create table if not exists public.coach_feedback (
  coach_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  athlete_id uuid not null references auth.users(id) on delete cascade,
  session_key text not null,
  text text not null default '',
  coach_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (coach_id, athlete_id, session_key)
);
alter table public.coach_feedback enable row level security;
drop policy if exists coach_write on public.coach_feedback;
create policy coach_write on public.coach_feedback for all to authenticated
  using (coach_id = (select auth.uid()) and public.is_coach_of(athlete_id))
  with check (coach_id = (select auth.uid()) and public.is_coach_of(athlete_id));
drop policy if exists athlete_read on public.coach_feedback;
create policy athlete_read on public.coach_feedback for select to authenticated
  using (athlete_id = (select auth.uid()));
revoke all on public.coach_feedback from anon;
grant select, insert, update, delete on public.coach_feedback to authenticated;

-- 3. Suppression de compte : bilans et retours partent aussi -------------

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

  if to_regclass('public.coach_feedback') is not null then
    delete from public.coach_feedback where coach_id = me or athlete_id = me;
  end if;
  if to_regclass('public.weekly_checkins') is not null then
    delete from public.weekly_checkins where user_id = me;
  end if;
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
