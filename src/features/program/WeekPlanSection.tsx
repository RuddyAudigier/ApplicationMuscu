import { useId } from 'react';
import { todayIso } from '@/domain/dates';
import type { CycleId, Session } from '@/domain/model';
import { emptyWeekPlan, setPlanDay, WEEKDAYS } from '@/domain/planning';
import { sessionCode, sessionsOfCycle } from '@/domain/sessions';
import { useSaveWeekPlan, useViewer, useWeekPlan } from '@/data/queries';
import { ErrorNotice, Field, SectionTitle, Skeleton, useToast } from '@/ui';
import styles from './WeekPlanSection.module.css';

/**
 * « Ma semaine » : une semaine type par cycle (celui de l'onglet affiché). Chaque jour, repos
 * ou une séance du cycle : « lundi : Haut du corps, jeudi : Bas du corps, samedi : Full body ».
 * Espace coach : planning de l'athlète en lecture seule.
 */
export function WeekPlanSection({ sessions, cycle }: { sessions: Session[]; cycle: CycleId }) {
  const id = useId();
  const readOnly = useViewer() !== null;
  const toast = useToast();
  const planQuery = useWeekPlan();
  const save = useSaveWeekPlan();
  const ofCycle = sessionsOfCycle(sessions, cycle);

  let body;
  if (planQuery.isError) {
    body = (
      <ErrorNotice message="Impossible de charger ton planning." onRetry={() => { void planQuery.refetch(); }} />
    );
  } else if (planQuery.isPending) {
    body = <Skeleton height={160} />;
  } else if (ofCycle.length === 0) {
    body = <p className={styles.hint}>Crée d’abord une séance dans le cycle {cycle}.</p>;
  } else if (readOnly) {
    const plan = planQuery.data ?? emptyWeekPlan();
    body = (
      <dl className={styles.days}>
        {WEEKDAYS.map((name, day) => {
          const chosen = plan.days[cycle][day] ?? null;
          const s = chosen === null ? undefined : ofCycle.find((x) => x.id === chosen);
          return (
            <div key={name} className={styles.day}>
              <dt>{name}</dt>
              <dd className={styles.hint}>{s ? `${sessionCode(cycle)} : ${s.name}` : 'Repos'}</dd>
            </div>
          );
        })}
      </dl>
    );
  } else {
    const plan = planQuery.data ?? emptyWeekPlan();
    const change = (day: number, value: string): void => {
      const next = setPlanDay(plan, todayIso(), cycle, day, value === '' ? null : value);
      save.mutate(next, {
        onError: (e) => { toast.show(`Planning non enregistré : ${e.message}`, 'error'); },
      });
    };
    body = (
      <ul className={styles.days}>
        {WEEKDAYS.map((name, day) => {
          const chosen = plan.days[cycle][day] ?? null;
          // Séance supprimée ou passée dans l'autre cycle : affichée comme repos.
          const value = chosen !== null && ofCycle.some((s) => s.id === chosen) ? chosen : '';
          return (
            <li key={name}>
              <Field
                as="select"
                label={name}
                className={styles.day}
                value={value}
                disabled={save.isPending}
                onChange={(e) => { change(day, e.target.value); }}
              >
                <option value="">Repos</option>
                {ofCycle.map((s) => (
                  <option key={s.id} value={s.id}>{sessionCode(cycle)} : {s.name}</option>
                ))}
              </Field>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section className={styles.section} aria-labelledby={`${id}-title`}>
      <SectionTitle id={`${id}-title`}>{readOnly ? 'Semaine type' : 'Ma semaine'} · cycle {cycle}</SectionTitle>
      {!readOnly && (
        <p className={styles.hint}>
          Choisis la séance de chaque jour pendant les semaines du cycle {cycle}. Change d’onglet pour régler
          l’autre cycle : la bascule A/B est automatique.
        </p>
      )}
      {body}
    </section>
  );
}
