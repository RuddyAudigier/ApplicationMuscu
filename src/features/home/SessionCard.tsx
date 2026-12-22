import { Link } from 'react-router';
import { retryFailed } from '@/data/queries';
import type { CycleId, CycleState, Exercise, Performance, Session, WeekPlan } from '@/domain/model';
import { hasSchedule } from '@/domain/planning';
import { plural } from '@/domain/text';
import type { WorkoutState } from '@/domain/workout';
import { buttonClasses, ErrorNotice, Icon, Skeleton } from '@/ui';
import { nextPlannedSession } from './homeLogic';
import { ScheduledSessions } from './ScheduledSessions';
import styles from './HomeScreen.module.css';

/** Vue minimale d'une requête (données dérivées possibles, ex. cycle courant). */
export interface Query<T> {
  data: T | undefined;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  isSuccess: boolean;
  refetch: () => Promise<unknown>;
}

/** Carte « Reprendre » de la séance en cours. */
export function ActiveCard({ active }: { active: WorkoutState }) {
  const done = active.exercises.reduce((n, e) => n + e.series.filter((s) => s.validated).length, 0);
  return (
    // Nom accessible = texte visible (WCAG 2.5.3) ; les espaces explicites séparent les mots.
    <Link to="/workout" className={styles.dayCard}>
      <span className="visually-hidden">Reprendre </span>
      <div className={styles.dayHead}>
        <div className={styles.dayTitles}>
          <span className={styles.dayKicker}>Séance en cours{active.cycle ? ` · Cycle ${active.cycle}` : ''}</span>{' '}
          <span className={styles.dayName}>{active.sessionName}</span>
        </div>
        <span className={styles.play}><Icon name="play" size={20} /></span>
      </div>{' '}
      <div className={styles.dayStats}>
        <span className={styles.dayNumber}>{done}</span>{' '}
        <span className={styles.dayText}>
          {done > 1 ? 'séries validées' : 'série validée'}
          <br />
          Reprendre
        </span>
      </div>
    </Link>
  );
}

/** Carte de la séance du jour selon la semaine type (ou la suivante du cycle), avec son démarrage. */
export function SessionCard({
  cycle,
  cycleState,
  plan,
  sessionsQuery,
  perfsQuery,
  exercisesQuery,
  today,
  onStart,
}: {
  cycle: Query<CycleId>;
  cycleState: CycleState | null;
  /** Semaine type : `undefined` tant qu'elle charge (ou en erreur → mode sans planning). */
  plan: WeekPlan | null | undefined;
  sessionsQuery: Query<Session[]>;
  perfsQuery: Query<Performance[]>;
  exercisesQuery: Query<Exercise[]>;
  today: string;
  onStart: (s: Session, exercises: Exercise[]) => void;
}) {
  if (sessionsQuery.isError) {
    return (
      <ErrorNotice message="Impossible de charger les séances. Vérifie ta connexion puis réessaie." error={sessionsQuery.error} onRetry={retryFailed(sessionsQuery)} />
    );
  }
  if (sessionsQuery.data?.length === 0) {
    return (
      <div className={styles.empty}>
        <h2 className={styles.emptyTitle}>Aucune séance</h2>
        <p className={styles.emptyText}>Crée les séances de tes cycles A et B pour commencer.</p>
        <Link to="/program" className={buttonClasses('accent')}>Créer mon programme</Link>
      </div>
    );
  }
  if (perfsQuery.isError || cycle.isError) {
    return (
      <ErrorNotice
        message="Impossible de déterminer la séance du jour : historique ou cycle indisponible."
        onRetry={retryFailed(perfsQuery, cycle)}
      />
    );
  }
  if (sessionsQuery.data === undefined || perfsQuery.data === undefined || cycle.data === undefined || plan === undefined) {
    return (
      <div className={styles.skeletonCard} aria-busy="true">
        <span className="visually-hidden">Chargement de la séance du jour…</span>
        <Skeleton height={132} />
      </div>
    );
  }

  if (hasSchedule(plan) && cycleState) {
    return (
      <ScheduledSessions
        plan={plan}
        sessions={sessionsQuery.data}
        cycleState={cycleState}
        perfs={perfsQuery.data}
        exercises={exercisesQuery.isSuccess ? (exercisesQuery.data ?? null) : null}
        today={today}
        onStart={onStart}
      />
    );
  }

  const day = nextPlannedSession(sessionsQuery.data, cycle.data, perfsQuery.data, today);
  if (day.kind !== 'next') {
    return (
      <div className={styles.empty}>
        <h2 className={styles.emptyTitle}>
          {day.kind === 'all-done' ? 'Semaine bouclée' : `Aucune séance dans le cycle ${day.cycle}`}
        </h2>
        <p className={styles.emptyText}>
          {day.kind === 'all-done'
            ? `Toutes les séances du cycle ${day.cycle} sont faites cette semaine.`
            : `Ajoute une séance au cycle ${day.cycle} dans ton programme.`}
        </p>
        <Link to="/program" className={buttonClasses('accent')}>Voir le programme</Link>
      </div>
    );
  }

  const { session, code } = day;
  const series = session.exercises.reduce((n, e) => n + e.series, 0);
  // Jamais de démarrage sur une liste d'exercices de repli : il faut les vraies variantes.
  const exercises = exercisesQuery.isSuccess ? (exercisesQuery.data ?? null) : null;
  return (
    <>
      <button
        type="button"
        className={styles.dayCard}
        onClick={() => {
          if (exercises) onStart(session, exercises);
        }}
        disabled={exercises === null}
      >
        {/* Nom accessible = texte visible (WCAG 2.5.3) ; les espaces explicites séparent les mots. */}
        <span className="visually-hidden">Démarrer </span>
        <div className={styles.dayHead}>
          <div className={styles.dayTitles}>
            <span className={styles.dayKicker}>Séance du jour · {code}</span>{' '}
            <span className={styles.dayName}>{session.name}</span>
          </div>
          <span className={styles.play}><Icon name="play" size={20} /></span>
        </div>{' '}
        <div className={styles.dayStats}>
          <span className={styles.dayNumber}>{series}</span>{' '}
          <span className={styles.dayText}>
            {series > 1 ? 'séries prévues' : 'série prévue'}
            <br />
            sur {plural(session.exercises.length, 'exercice', 'exercices')}
          </span>
        </div>
      </button>
      {exercisesQuery.isError && (
        <ErrorNotice
          message="Impossible de charger les exercices : la séance ne peut pas démarrer."
          onRetry={retryFailed(exercisesQuery)}
        />
      )}
    </>
  );
}
