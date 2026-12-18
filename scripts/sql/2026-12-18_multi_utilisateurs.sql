-- =====================================================================
-- MyMuscle — 2026-12-18 : comptes utilisateurs (un espace privé par athlète)
-- =====================================================================
-- Remplace l'accès ouvert (« quiconque a la clé anon lit et écrit tout »)
-- par un accès par compte : chaque ligne appartient à un utilisateur
-- (colonne user_id) et la RLS ne laisse voir et modifier que les siennes.
--
-- AVANT de lancer ce script :
--   1. Supabase > Authentication > Providers : « Email » activé.
--   2. Crée TON compte : page « Créer un compte » de l'app, ou
--      Supabase > Authentication > Users > Add user (cocher « Auto Confirm »).
--   3. Remplace ton.email@exemple.com ci-dessous (ligne « owner_email »)
--      par l'e-mail de ce compte : toutes les données déjà en base lui
--      seront rattachées.
--
-- Rejouable : colonnes « if not exists », politiques recréées, et seules
-- les lignes sans propriétaire sont rattachées. Aucune donnée supprimée.
-- Après ce script, la clé anon seule ne donne plus accès à rien.
-- =====================================================================

begin;

do $$
declare
  owner_email constant text := 'ton.email@exemple.com';
  owner uuid;
  t text;
begin
  select id into owner from auth.users where lower(email) = lower(owner_email);
  if owner is null then
    raise exception 'Aucun compte pour %. Crée-le d''abord (voir l''en-tête du script).', owner_email;
  end if;

  foreach t in array array['exercises','muscle_groups','exercise_variants','sessions',
                           'session_exercises','performances','coach_notes',
                           'general_advice','cycle_state','week_plan','journal']
  loop
    -- Table d'une migration pas encore jouée : rien à faire.
    continue when to_regclass('public.' || t) is null;

    -- 1. Propriétaire de chaque ligne ; les lignes existantes vont au compte ci-dessus.
    --    Pas de cascade : supprimer un compte qui a des données échoue (voir docs/MULTI_UTILISATEURS.md).
    execute format('alter table %I add column if not exists user_id uuid references auth.users(id)', t);
    execute format('update %I set user_id = $1 where user_id is null', t) using owner;
    execute format('alter table %I alter column user_id set default auth.uid()', t);
    execute format('alter table %I alter column user_id set not null', t);
    execute format('create index if not exists %I on %I (user_id)', 'idx_' || t || '_user_id', t);

    -- 2. RLS : chaque compte connecté ne voit et ne modifie que ses lignes ; anon n'a plus rien.
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists app_all on %I', t);
    execute format('drop policy if exists own_rows on %I', t);
    execute format('create policy own_rows on %I for all to authenticated '
                   'using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;

  -- 3. Lignes uniques (conseils, cycle, planning, journal) : une par compte au lieu de « id = 1 ».
  --    L'app écrit avec « on conflict (user_id) » et ne lit que la ligne que la RLS lui laisse.
  foreach t in array array['general_advice','cycle_state','week_plan','journal']
  loop
    continue when to_regclass('public.' || t) is null;
    execute format('alter table %I drop constraint if exists %I', t, t || '_pkey');
    execute format('alter table %I drop constraint if exists %I', t, t || '_id_check');
    execute format('alter table %I alter column id drop default', t);
    execute format('alter table %I alter column id drop not null', t);
    execute format('alter table %I add primary key (user_id)', t);
  end loop;
end $$;

-- 4. La vue des exercices applique la RLS de l'utilisateur qui la lit.
do $$
begin
  if to_regclass('public.exercises_with_muscles') is not null then
    alter view exercises_with_muscles set (security_invoker = true);
    revoke all on exercises_with_muscles from anon;
    grant select on exercises_with_muscles to authenticated;
  end if;
end $$;

commit;

-- Vérification (doit renvoyer tes lignes une fois connecté dans l'app, et 0 avec la clé anon seule) :
--   select count(*) from performances;
