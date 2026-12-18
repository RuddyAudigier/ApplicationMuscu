-- =====================================================================
-- MyMuscle — 2026-12-18 : « Supprimer mon compte » (RGPD)
-- =====================================================================
-- Ajoute la fonction delete_my_account(), appelée par l'app depuis
-- Réglages > Supprimer mon compte. Elle efface TOUTES les lignes du
-- compte connecté (séries, exercices, séances, journal, cycle…) puis le
-- compte lui-même. Un compte ne peut supprimer que lui-même (auth.uid()).
--
-- À jouer APRÈS 2026-12-18_multi_utilisateurs.sql. Rejouable.
-- =====================================================================

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  t text;
begin
  if me is null then
    raise exception 'Non connecté';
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
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
