-- Recopie public.session_warmups dans journal.warmups.routines : un échauffement par séance,
-- au format de l'appli : routines[sessions.id] = [{ id, name, block, dosage, note }, …] dans l'ordre de position.
-- Fermer l'appli avant de lancer : elle réécrit tout le journal à chaque sauvegarde.
-- Seules les clés routines, bySession et catalog de warmups sont touchées
-- (sleep, naps, setups, coachNotes, supersets intacts). L'ancien format (catalog / bySession)
-- est retiré pour ces séances ; le catalogue est vidé s'il ne sert plus à aucune séance.

begin;

with new_routines as (
  select jsonb_object_agg(t.session_id, t.steps) as routines
  from (
    select sw.session_id::text as session_id,
           jsonb_agg(jsonb_build_object(
             'id', gen_random_uuid()::text,
             'name', trim(sw.name),
             'block', coalesce(trim(sw.block), ''),
             'dosage', coalesce(trim(sw.dosage), ''),
             'note', coalesce(trim(sw.note), '')
           ) order by sw.position) as steps
    from public.session_warmups sw
    group by sw.session_id
  ) t
),
merged as (
  select j.id,
         coalesce(j.warmups->'routines', '{}'::jsonb) || coalesce(nr.routines, '{}'::jsonb) as routines,
         coalesce(j.warmups->'bySession', '{}'::jsonb)
           - coalesce((select array_agg(k) from jsonb_object_keys(coalesce(nr.routines, '{}'::jsonb)) k), '{}'::text[]) as by_session
  from public.journal j, new_routines nr
  where j.id = 1
)
update public.journal j
set warmups = jsonb_set(
                jsonb_set(
                  jsonb_set(coalesce(j.warmups, '{}'::jsonb), '{routines}', m.routines),
                  '{bySession}', m.by_session
                ),
                '{catalog}',
                case when m.by_session = '{}'::jsonb then '[]'::jsonb else coalesce(j.warmups->'catalog', '[]'::jsonb) end
              ),
    updated_at = now()
from merged m
where j.id = m.id;

-- Vérification : séance, bloc, exercice, dosage, note, dans l'ordre.
select s.name as seance, st.pos as position,
       st.step->>'block' as bloc, st.step->>'name' as exercice,
       st.step->>'dosage' as dosage, st.step->>'note' as note
from public.journal j
join public.sessions s on j.warmups->'routines' ? s.id::text
cross join lateral jsonb_array_elements(j.warmups->'routines'->(s.id::text)) with ordinality as st(step, pos)
where j.id = 1
order by s.name, st.pos;

commit;
