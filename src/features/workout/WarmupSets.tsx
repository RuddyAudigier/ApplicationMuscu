import { stepReps, stepWeight } from '@/domain/numbers';
import type { WorkoutExercise } from '@/domain/workout';
import { IconButton } from '@/ui';
import { StepButton } from './StepButton';
import styles from './WorkoutScreen.module.css';

interface WarmupSetsProps {
  we: WorkoutExercise;
  onChange: (index: number, field: 'reps' | 'kg', value: string) => void;
  onRemove: (index: number) => void;
}

/** Séries de chauffe : atténuées, jamais validées ni classées (hors performances et PR). */
export function WarmupSets({ we, onChange, onRemove }: WarmupSetsProps) {
  const step = (index: number, field: 'reps' | 'kg', dir: 1 | -1): void => {
    const w = we.warmupSets[index];
    if (!w) return;
    const next = field === 'reps' ? stepReps(w.reps, dir) : stepWeight(w.kg, dir);
    if (next !== null && next !== w[field]) onChange(index, field, next);
  };
  return (
    <div className={styles.warmupSets}>
      {we.warmupSets.length > 0 && (
        <ul className={styles.warmupSetList} aria-label={`Séries de chauffe — ${we.name}`}>
          {we.warmupSets.map((w, i) => (
            <li key={i} className={styles.warmupSet}>
              <span className={styles.warmupSetN}>Chauffe</span>
              <IconButton
                icon="trash"
                label={`Supprimer la série de chauffe ${String(i + 1)}`}
                onClick={() => {
                  onRemove(i);
                }}
              />
              <div className={styles.warmupFields}>
                <span className={styles.warmupGroup}>
                  <StepButton
                    dir="minus"
                    label="Retirer une rep (chauffe)"
                    onClick={() => {
                      step(i, 'reps', -1);
                    }}
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Reps"
                    aria-label={`Reps de la série de chauffe ${String(i + 1)}`}
                    value={w.reps}
                    className={styles.warmupInput}
                    onChange={(e) => {
                      onChange(i, 'reps', e.target.value);
                    }}
                  />
                  <StepButton
                    dir="plus"
                    label="Ajouter une rep (chauffe)"
                    onClick={() => {
                      step(i, 'reps', 1);
                    }}
                  />
                </span>
                <span aria-hidden="true">×</span>
                <span className={styles.warmupGroup}>
                  <StepButton
                    dir="minus"
                    label="Retirer 0,5 kg (chauffe)"
                    onClick={() => {
                      step(i, 'kg', -1);
                    }}
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="kg"
                    aria-label={`Poids de la série de chauffe ${String(i + 1)}`}
                    value={w.kg}
                    className={styles.warmupInput}
                    onChange={(e) => {
                      onChange(i, 'kg', e.target.value);
                    }}
                  />
                  <StepButton
                    dir="plus"
                    label="Ajouter 0,5 kg (chauffe)"
                    onClick={() => {
                      step(i, 'kg', 1);
                    }}
                  />
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
