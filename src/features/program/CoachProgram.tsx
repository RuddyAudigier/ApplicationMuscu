import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAppPath, useCycleState, useSessions, useWeekPlan, type CoachViewer } from '@/data/queries';
import { firstName } from '@/domain/coach';
import { cycleStatus, defaultCycleState } from '@/domain/cycles';
import { todayIso } from '@/domain/dates';
import type { CycleId, Session, WeekPlan } from '@/domain/model';
import { WEEKDAYS } from '@/domain/planning';
import { plural } from '@/domain/text';
import { Button, EmptyState, ErrorNotice, PageHeader, SectionTitle, Segmented, Skeleton } from '@/ui';
import { sessionsOfCycle } from './programModel';
import { SessionBuilder } from './SessionBuilder';
import styles from './CoachProgram.module.css';

/** « lundi et jeudi » : jours de la semaine type où la séance est prévue, `''` si aucun. */
function plannedDays(plan: WeekPlan | null | undefined, cycle: CycleId, sessionId: string): string {
  const days = (plan?.days[cycle] ?? []).flatMap((id, i) => (id === sessionId ? [(WEEKDAYS[i] ?? '').toLowerCase()] : []));
  return days.length > 1 ? `${days.slice(0, -1).join(', ')} et ${days[days.length - 1] ?? ''}` : (days[0] ?? '');
}

/** Programme d'un athlète, chez son coach : séances par cycle, à modifier ou à ajouter ; le reste est réglé par l'athlète. */
export function CoachProgram({ viewer }: { viewer: CoachViewer }) {
  const navigate = useNavigate();
  const appPath = useAppPath();
  const today = todayIso();
  const cycleQuery = useCycleState();
  const sessionsQuery = useSessions();
  const plan = useWeekPlan();
  const [chosen, setChosen] = useState<CycleId | null>(null);
  const [builder, setBuilder] = useState<{ session: Session | null } | null>(null);
  const current = cycleQuery.isSuccess ? cycleStatus(cycleQuery.data ?? defaultCycleState(today), today).current : null;
  const cycle = chosen ?? current ?? 'A';
  const name = firstName(viewer.athleteName);
  const sessions = sessionsQuery.data ?? [];
  const list = sessionsOfCycle(sessions, cycle);
  const unassigned = sessionsOfCycle(sessions, null);

  const card = (s: Session, inCycle: CycleId | null) => {
    const series = s.exercises.reduce((n, e) => n + e.series, 0);
    const days = inCycle ? plannedDays(plan.data, inCycle, s.id) : '';
    return (
      <li key={s.id} className={styles.card}>
        <div className={styles.cardHead}>
          <h3 className={styles.name}>{s.name}</h3>
          <Button variant="secondary" aria-label={`Modifier ${s.name}`} onClick={() => { setBuilder({ session: s }); }}>Modifier</Button>
        </div>
        <Link to={appPath(`/program/${s.id}`)} className={styles.detail} aria-label={`Voir le détail de ${s.name}`}>
          <span className={styles.muted}>
            {[plural(s.exercises.length, 'exercice', 'exercices'), plural(series, 'série', 'séries'), days].filter((t) => t !== '').join(' · ')}
          </span>
          <span className={styles.exercises}>{s.exercises.map((e) => e.name).join(' · ') || 'Aucun exercice'}</span>
        </Link>
      </li>
    );
  };

  return (
    <div className={styles.screen}>
      <div>
        <PageHeader title="Programme" onBack={() => { void navigate(appPath('/')); }} />
        <p className={styles.muted}>Tes modifications s’appliquent tout de suite chez {name}.</p>
      </div>

      <Segmented
        label="Cycle"
        options={(['A', 'B'] as const).map((c) => ({ value: c, label: `Cycle ${c}${c === current ? ' · en cours' : ''}` }))}
        value={cycle}
        onChange={setChosen}
        className={styles.cycles}
      />

      {sessionsQuery.isError ? (
        <ErrorNotice message="Impossible de charger les séances." onRetry={() => void sessionsQuery.refetch()} />
      ) : sessionsQuery.isPending || cycleQuery.isPending ? (
        <Skeleton height={220} />
      ) : list.length === 0 ? (
        <EmptyState icon="list" title={`Aucune séance dans le cycle ${cycle}`} message="Crée une séance et choisis ses exercices." />
      ) : (
        <ul className={styles.list} aria-label={`Séances du cycle ${cycle}`}>{list.map((s) => card(s, cycle))}</ul>
      )}

      {unassigned.length > 0 && (
        <section className={styles.list} aria-labelledby="coach-program-unassigned">
          <SectionTitle id="coach-program-unassigned">Sans cycle</SectionTitle>
          <ul className={styles.list}>{unassigned.map((s) => card(s, null))}</ul>
        </section>
      )}

      <Button variant="accent" icon="plus" fullWidth disabled={!sessionsQuery.isSuccess} onClick={() => { setBuilder({ session: null }); }}>
        Nouvelle séance
      </Button>

      <div className={styles.info}>
        <strong>Reste à l’athlète</strong>
        <span className={styles.muted}>Échauffement, supersets, semaine type et changement de cycle : {name} les règle dans son app.</span>
      </div>

      {builder && <SessionBuilder session={builder.session} defaultCycle={cycle} onClose={() => { setBuilder(null); }} />}
    </div>
  );
}
