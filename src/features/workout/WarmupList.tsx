import type { WorkoutState } from '@/domain/workout';
import { cx } from '@/ui';
import styles from './WorkoutScreen.module.css';

/** Liste à cocher de l'échauffement, groupée par bloc. */
export function WarmupList({ warmup, onToggle }: { warmup: WorkoutState['warmup']; onToggle: (index: number) => void }) {
  return (
    <ul className={styles.warmupList} aria-label="Exercices d’échauffement">
      {warmup.map((w, i) => (
        <li key={i}>
          {w.block !== '' && w.block !== warmup[i - 1]?.block && <span className={styles.warmupBlock}>{w.block}</span>}
          <label className={cx(styles.warmupItem, w.done && styles.warmupItemDone)}>
            <input
              type="checkbox"
              checked={w.done}
              onChange={() => {
                onToggle(i);
              }}
            />
            <span className={styles.warmupText}>
              <span className={styles.warmupName}>{w.name}</span>
              {w.detail !== '' && <span className={styles.muted}>{w.detail}</span>}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
