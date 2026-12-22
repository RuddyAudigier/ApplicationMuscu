-- =====================================================================
-- MyMuscle — 2026-12-22 : captures nutrition, jour par jour
-- =====================================================================
-- 1. nutrition_captures : une ligne par image (plusieurs par jour).
--    L'athlète ajoute et supprime les siennes, son coach les lit
--    pendant le lien.
-- 2. Espace de fichiers privé « nutrition » (images JPEG, 5 Mo max) :
--    chaque compte n'écrit que dans son dossier, le coach lit celui de
--    ses athlètes pendant le lien.
-- 3. delete_my_account() efface aussi les captures (les images sont
--    supprimées par l'app juste avant).
--
-- À jouer APRÈS 2026-12-20_bilans_retours.sql. Rejouable. Aucune donnée
-- supprimée. Marqueurs $fn$ (pas de $$) : copier-coller sans risque.
-- =====================================================================

begin;

-- 1. Captures -----------------------------------------------------------

create table if not exists public.nutrition_captures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  path text not null unique,
  created_at timestamptz not null default now(),
  -- Une ligne ne peut désigner qu'une image du dossier de son propriétaire.
  constraint nutrition_captures_own_folder check (path like user_id::text || '/%')
);
create index if not exists nutrition_captures_user_day on public.nutrition_captures (user_id, day);
alter table public.nutrition_captures enable row level security;
drop policy if exists own_rows on public.nutrition_captures;
create policy own_rows on public.nutrition_captures for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists coach_read on public.nutrition_captures;
create policy coach_read on public.nutrition_captures for select to authenticated
  using (public.is_coach_of(user_id));
revoke all on public.nutrition_captures from anon;
grant select, insert, update, delete on public.nutrition_captures to authenticated;

-- 2. Images -------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nutrition', 'nutrition', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

-- Vrai si le dossier (= identifiant du compte) est celui d'un athlète suivi.
create or replace function public.is_coach_of_folder(folder text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (
    select 1 from public.coach_links
    where coach_id = (select auth.uid()) and athlete_id::text = folder and status = 'active'
  );
$fn$;
revoke all on function public.is_coach_of_folder(text) from public, anon;
grant execute on function public.is_coach_of_folder(text) to authenticated;

drop policy if exists nutrition_own_read on storage.objects;
create policy nutrition_own_read on storage.objects for select to authenticated
  using (bucket_id = 'nutrition' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists nutrition_own_insert on storage.objects;
create policy nutrition_own_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'nutrition' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists nutrition_own_delete on storage.objects;
create policy nutrition_own_delete on storage.objects for delete to authenticated
  using (bucket_id = 'nutrition' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists nutrition_coach_read on storage.objects;
create policy nutrition_coach_read on storage.objects for select to authenticated
  using (bucket_id = 'nutrition' and public.is_coach_of_folder((storage.foldername(name))[1]));

-- 3. Suppression de compte : les captures partent aussi ------------------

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

  if to_regclass('public.nutrition_captures') is not null then
    delete from public.nutrition_captures where user_id = me;
  end if;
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
