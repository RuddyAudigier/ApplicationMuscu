import type { Variant } from '@/domain/model';
import { formatDecimal, formatWeight } from '@/domain/numbers';
import type { PrKind } from '@/domain/records';
import { variantLabel } from '@/domain/variants';
import type { WorkoutExercise } from '@/domain/workout';
import { Badge } from '@/ui';
import { isSameVariant } from './livePr';
import styles from './WorkoutScreen.module.css';

/** Libellé de la pastille PR d'une série faite. */
const PR_BADGE: Record<PrKind, string> = {
  charge: 'PR',
  reps: 'PR',
  hybride: 'PR',
  donnees: 'Prise de données',
};

interface DoneSeriesProps {
  we: WorkoutExercise;
  prs: (PrKind | null)[];
  /** Série dont la pastille s'anime (record battu à l'instant). */
  burstSerie: number | null;
  variants: Variant[];
  /** Rouvre la série (déverrouillage) pour la corriger. */
  onEdit: (serie: number) => void;
}

/** Séries validées de l'exercice, chacune déverrouillable pour correction. */
export function DoneSeries({ we, prs, burstSerie, variants, onEdit }: DoneSeriesProps) {
  const done = we.series.map((s, i) => ({ s, i })).filter(({ s }) => s.validated);
  if (done.length === 0) return null;
  const multi = variants.length > 1;
  return (
    <ul className={styles.done} aria-label="Séries faites">
      {done.map(({ s, i }) => {
        const v = variants.find((x) => isSameVariant(x, s.variantKey));
        return (
          <li key={i} className={styles.doneRow}>
            <span className={styles.doneN}>S{i + 1}</span>
            <span className={styles.doneValue}>
              {s.reps} × {formatWeight(s.kg)}{' '}
              <span className={styles.doneMeta}>
                kg · RPE {formatDecimal(s.rpe)}
                {multi && ` · ${variantLabel(v?.name ?? s.variantKey)}`}
              </span>
            </span>
            <span className={styles.doneActions}>
              {prs[i] && (
                <Badge tone="pr" className={i === burstSerie ? styles.prBurst : undefined}>
                  {PR_BADGE[prs[i]]}
                </Badge>
              )}
              <button
                type="button"
                className={styles.editBtn}
                aria-label={`Modifier la série ${String(i + 1)}`}
                onClick={() => {
                  onEdit(i);
                }}
              >
                Modifier
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
