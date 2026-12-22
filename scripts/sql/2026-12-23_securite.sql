-- =====================================================================
-- MyMuscle — 2026-12-23 : sécurité des liens coach / athlète
-- =====================================================================
-- 1. guard_owner : une ligne ne change jamais de propriétaire, et un
--    coach ne peut que RENOMMER dans les séries de son athlète (nom de
--    l'exercice, de la séance, de la variante). Reps, charge, RPE et date
--    restent à l'athlète, même en appelant l'API sans passer par l'app.
-- 2. Clés « même propriétaire » : une ligne ne peut plus désigner un
--    exercice ou une variante d'un autre compte. Avant, un
--    ancien coach pouvait ainsi bloquer la suppression d'un compte.
--
-- À jouer APRÈS 2026-12-19_coach.sql. Rejouable. Aucune donnée modifiée :
-- les clés s'appliquent aux nouvelles écritures (« not valid »).
-- Marqueurs $fn$ / $do$ (pas de $$) : copier-coller sans risque.
-- =====================================================================

begin;

create or replace function public.guard_owner()
returns trigger
language plpgsql
set search_path = ''
as $fn$
declare
  renames constant text[] := array['exercise_name','session_name','variant_id','variant_name'];
begin
  -- Tableau de bord Supabase et scripts : pas de compte connecté, rien à limiter.
  if auth.uid() is null then
    return new;
  end if;
  if new.user_id is distinct from old.user_id
     or (tg_table_name = 'performances' and old.user_id <> auth.uid()
         and to_jsonb(new) - renames is distinct from to_jsonb(old) - renames) then
    raise exception 'Modification refusée' using errcode = '42501';
  end if;
  return new;
end;
$fn$;

do $do$
declare
  t text;
  r record;
begin
  foreach t in array array['exercises','muscle_groups','exercise_variants','sessions','session_exercises','performances']
  loop
    continue when to_regclass('public.' || t) is null;
    execute format('drop trigger if exists guard_owner on public.%I', t);
    execute format('create trigger guard_owner before update on public.%I '
                   'for each row execute function public.guard_owner()', t);
  end loop;

  -- Pas de seconde clé sur session_exercises : l'app lit les séances avec leurs exercices en une requête,
  -- et deux clés entre les mêmes tables rendent cette lecture ambiguë (PGRST201). Retirées si déjà posées.
  -- Sans risque : ces liens s'effacent en cascade, ils ne bloquent aucune suppression.
  alter table public.session_exercises drop constraint if exists session_exercises_exercise_id_owner;
  alter table public.session_exercises drop constraint if exists session_exercises_session_id_owner;

  for r in
    select * from (values
      ('muscle_groups',     'exercise_id', 'exercises',         'cascade'),
      ('exercise_variants', 'exercise_id', 'exercises',         'cascade'),
      ('coach_notes',       'exercise_id', 'exercises',         'cascade'),
      ('performances',      'exercise_id', 'exercises',         'restrict'),
      ('performances',      'variant_id',  'exercise_variants', 'restrict')
    ) as v(child, col, parent, rule)
  loop
    continue when to_regclass('public.' || r.child) is null or to_regclass('public.' || r.parent) is null;
    execute format('create unique index if not exists %I on public.%I (id, user_id)', r.parent || '_id_owner', r.parent);
    execute format('alter table public.%I drop constraint if exists %I', r.child, r.child || '_' || r.col || '_owner');
    execute format('alter table public.%I add constraint %I foreign key (%I, user_id) '
                   'references public.%I (id, user_id) on delete %s not valid',
                   r.child, r.child || '_' || r.col || '_owner', r.col, r.parent, r.rule);
  end loop;
end $do$;

commit;

notify pgrst, 'reload schema';
