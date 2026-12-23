import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { retryFailed, useAppPath, useExercises, useJournal, usePerformances } from '@/data/queries';
import { longDate, MONTHS } from '@/domain/dates';
import type { SessionLog } from '@/domain/journal';
import type { Exercise, Performance } from '@/domain/model';
import { formatWeight } from '@/domain/numbers';
import { reportFromHistory, type ReportExercise } from '@/domain/report';
import { doneSessions, type DoneSession } from '@/domain/sessions';
import { plural } from '@/domain/text';
import { formatDuration } from '@/features/report';
import { Badge, Button, cx, EmptyState, ErrorNotice, PageHeader, Skeleton, useGoBack } from '@/ui';
import styles from './Logbook.module.css';

const PAGE = 10;
const NO_LOGS: SessionLog[] = [];

/** « décembre 2026 » */
const monthOf = (iso: string): string => `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''} ${iso.slice(0, 4)}`;

/** Séries d'un exercice : « 8 × 80 », les PR en citron. */
function ExerciseLine({ exercise }: { exercise: ReportExercise }) {
  const several = new Set(exercise.series.map((s) => s.variant)).size > 1;
  return (
    <li className={styles.exercise}>
      <span className={styles.exerciseName}>
        {exercise.name}
        {!several && exercise.variant !== '' && exercise.variant !== 'Classique' && (
          <span className={styles.variant}> · {exercise.variant}</span>
        )}
      </span>
      <span className={styles.sets}>
        {exercise.series.map((s) => (
          <span key={s.n} className={cx(styles.set, s.isPr && styles.setPr)}>
            {s.reps} × {formatWeight(s.weight)}
            {several && ` ${s.variant}`}
            {s.isPr && <span className="visually-hidden"> (PR)</span>}
          </span>
        ))}
      </span>
    </li>
  );
}

/** Une séance du journal ; mêmes séries, PR et durée que son compte rendu, ouvert au toucher. */
function SessionEntry({ session, perfs, exercises, logs }: {
  session: DoneSession; perfs: Performance[]; exercises: Exercise[]; logs: SessionLog[];
}) {
  const appPath = useAppPath();
  const report = useMemo(() => reportFromHistory(session, perfs, exercises, logs), [session, perfs, exercises, logs]);
  if (!report) return null;
  const query = new URLSearchParams({ date: session.date, seance: session.sessionName }).toString();
  return (
    <li>
      <Link to={appPath(`/report?${query}`)} className={styles.card}>
        <span className={styles.head}>
          <span className={styles.titles}>
            <span className={styles.name}>{session.sessionName}</span>
            <span className={styles.meta}>
              {longDate(session.date)} · {plural(report.seriesCount, 'série')}
              {report.durationMin > 0 && ` · ${formatDuration(report.durationMin)}`}
            </span>
          </span>
          {report.prCount > 0 && <Badge tone="pr">{plural(report.prCount, 'PR', 'PR')}</Badge>}
        </span>
        <ul className={styles.exercises}>
          {report.exercises.filter((e) => e.series.length > 0).map((e, i) => <ExerciseLine key={i} exercise={e} />)}
        </ul>
      </Link>
    </li>
  );
}

/** Journal : toutes les séances faites, de la plus récente à la plus ancienne ; aussi dans l'espace d'un athlète. */
export function LogbookScreen() {
  const appPath = useAppPath();
  const back = useGoBack(appPath('/'));
  const perfs = usePerformances();
  const exercises = useExercises();
  const journal = useJournal();
  const [shown, setShown] = useState(PAGE);
  const sessions = useMemo(() => doneSessions(perfs.data ?? []), [perfs.data]);
  const months = useMemo(() => {
    const out: { month: string; sessions: DoneSession[] }[] = [];
    for (const s of sessions.slice(0, shown)) {
      const month = monthOf(s.date);
      const last = out[out.length - 1];
      if (last?.month === month) last.sessions.push(s);
      else out.push({ month, sessions: [s] });
    }
    return out;
  }, [sessions, shown]);
  // Journal en panne : la liste reste utile sans lui (ordre des exercices et durée en moins).
  const ready = perfs.data !== undefined && exercises.data !== undefined && !journal.isPending;
  const failed = perfs.isError || exercises.isError;

  return (
    <div className={styles.screen}>
      <PageHeader title="Journal" onBack={back} />
      {ready ? (
        sessions.length === 0 ? (
          <EmptyState icon="book" title="Aucune séance" message="Chaque séance terminée s’ajoute ici, avec toutes ses séries." />
        ) : (
          <>
            <p className={styles.count}>{plural(sessions.length, 'séance')} · touche une séance pour son compte rendu</p>
            {months.map((m) => (
              <section key={m.month} className={styles.month} aria-label={m.month}>
                <h2 className={styles.monthTitle}>{m.month}</h2>
                <ul className={styles.list}>
                  {m.sessions.map((s) => (
                    <SessionEntry
                      key={s.key}
                      session={s}
                      perfs={perfs.data}
                      exercises={exercises.data}
                      logs={journal.data?.logs ?? NO_LOGS}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {shown < sessions.length && (
              <Button variant="secondary" fullWidth onClick={() => { setShown(shown + PAGE); }}>
                Voir les séances précédentes
              </Button>
            )}
          </>
        )
      ) : failed ? (
        <ErrorNotice message="Impossible de charger le journal. Vérifie ta connexion puis réessaie." onRetry={retryFailed(perfs, exercises)} />
      ) : (
        <div aria-busy="true" className={styles.list}>
          <span className="visually-hidden">Chargement du journal…</span>
          <Skeleton height={150} />
          <Skeleton height={150} />
        </div>
      )}
    </div>
  );
}
