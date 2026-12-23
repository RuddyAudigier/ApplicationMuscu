import { useMemo } from 'react';
import { isoToShortFr } from '@/domain/dates';
import { lastTime } from '@/domain/logbook';
import type { Performance, Variant } from '@/domain/model';
import { formatDecimal, formatWeight } from '@/domain/numbers';
import { cx } from '@/ui';
import styles from './WorkoutScreen.module.css';

interface LastTimeProps {
  perfs: Performance[];
  exerciseId: string;
  variant: Variant;
  date: string;
  sessionName: string;
  /** Rang de la série en cours parmi celles de cette variante (0 = première) : sa jumelle est mise en avant. */
  rank: number;
}

/** Séries faites la dernière fois avec cet exercice et cette variante ; rien si c'est la première fois. */
export function LastTime({ perfs, exerciseId, variant, date, sessionName, rank }: LastTimeProps) {
  const last = useMemo(
    () => lastTime(perfs, exerciseId, variant, { date, sessionName }),
    [perfs, exerciseId, variant, date, sessionName],
  );
  if (!last) return null;
  return (
    <section className={styles.last} aria-label="La dernière fois">
      <p className={styles.lastTitle}>La dernière fois · {isoToShortFr(last.date)}</p>
      <ul className={styles.lastSets}>
        {last.series.map((s, i) => (
          <li key={s.id} className={cx(styles.lastSet, i === rank && styles.lastSetOn)} aria-current={i === rank || undefined}>
            <span className={styles.lastN}>S{i + 1}</span> {s.reps} × {formatWeight(s.weight ?? 0)}
            {i === rank && s.rpe !== null && <span className={styles.lastN}> · RPE {formatDecimal(s.rpe)}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
