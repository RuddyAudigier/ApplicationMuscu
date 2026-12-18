import { Icon } from '@/ui';
import styles from './Auth.module.css';

/** Logo MyMuscle : carré citron, haltère noire, nom en Space Grotesk. */
export function Brand({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className={styles.brand} data-size={size}>
      <span className={styles.mark} aria-hidden="true">
        <Icon name="dumbbell" size={size === 'lg' ? 30 : 22} />
      </span>
      <span className={styles.wordmark}>MyMuscle</span>
    </span>
  );
}

/** Hauteurs (en %) des barres : un tableau de records qui monte, la dernière est le PR. */
const BARS = [22, 30, 27, 38, 35, 46, 44, 55, 52, 63, 70, 78, 86, 100];

/** Motif décoratif : progression de records, dernière barre en citron marquée « PR ». */
export function RecordBars() {
  return (
    <div className={styles.bars} aria-hidden="true">
      {BARS.map((h, i) => (
        <span
          key={i}
          className={styles.bar}
          data-level={i === BARS.length - 1 ? 'pr' : i >= BARS.length - 4 ? 'hot' : undefined}
          style={{ height: `${String(h)}%`, animationDelay: `${String(i * 45)}ms` }}
        />
      ))}
      <span className={styles.prTag}>PR</span>
    </div>
  );
}
