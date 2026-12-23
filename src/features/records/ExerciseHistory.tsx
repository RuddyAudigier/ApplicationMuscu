import { useState } from 'react';
import { Link } from 'react-router';
import { useAppPath } from '@/data/queries';
import { fullDate } from '@/domain/dates';
import type { ExerciseEntry } from '@/domain/logbook';
import { formatDecimal, formatWeight } from '@/domain/numbers';
import { Button, EmptyState } from '@/ui';
import styles from './Records.module.css';

const PAGE = 15;

/** Chaque fois où l'exercice a été fait, série par série ; un toucher ouvre le compte rendu du jour. */
export function ExerciseHistory({ entries }: { entries: ExerciseEntry[] }) {
  const appPath = useAppPath();
  const [shown, setShown] = useState(PAGE);
  if (entries.length === 0) {
    return <EmptyState title="Pas encore d’historique" message="Chaque séance avec cet exercice s’ajoute ici." />;
  }
  return (
    <>
      <ul className={styles.history} aria-label="Historique de l’exercice">
        {entries.slice(0, shown).map((e) => (
          <li key={`${e.date}|${e.sessionName}`}>
            <Link
              to={appPath(`/report?${new URLSearchParams({ date: e.date, seance: e.sessionName }).toString()}`)}
              className={styles.historyCard}
            >
              <span className={styles.historyDate}>{fullDate(e.date)}</span>
              <span className={styles.historyName}>{e.sessionName}</span>
              <span className={styles.historySets}>
                {e.series.map((s, i) => (
                  <span key={s.id} className={styles.historySet}>
                    <span className={styles.historyN}>S{i + 1}</span>
                    {s.reps} × {formatWeight(s.weight ?? 0)} kg
                    {s.rpe !== null && <span className={styles.historyRpe}>RPE {formatDecimal(s.rpe)}</span>}
                  </span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {shown < entries.length && (
        <Button variant="secondary" fullWidth onClick={() => { setShown(shown + PAGE); }}>
          Voir les séances précédentes
        </Button>
      )}
    </>
  );
}
