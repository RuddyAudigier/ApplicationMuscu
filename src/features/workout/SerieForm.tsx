import { useId, useRef } from 'react';
import { formatWeight, stepReps, stepWeight } from '@/domain/numbers';
import { canValidate, type SerieEntry } from '@/domain/workout';
import { Button, cx, Icon, IconButton, Pill } from '@/ui';
import { StepButton } from './StepButton';
import styles from './WorkoutScreen.module.css';

const RPES = [6, 7, 8, 9, 10] as const;

interface SerieFormProps {
  serie: SerieEntry;
  n: number;
  /** « Mes records » indisponible tant que l'exercice (et ses variantes) n'est pas connu. */
  recordsAvailable: boolean;
  onOpenRecords: () => void;
  /** Supprime cette série à faire ; `null` si c'est la dernière de l'exercice. */
  onRemove: (() => void) | null;
  onChange: (field: 'reps' | 'kg', value: string) => void;
  onRpe: (value: number) => void;
  onValidate: () => void;
  stopLabel: string | null;
  onStop: () => void;
}

/** Phrase de la cible ; le record voisin qui la fixe est rappelé entre parenthèses. */
function targetText(serie: SerieEntry): string {
  const { target } = serie;
  if (!target) return 'Pas encore de cible · ouvre « Mes records »';
  const { reps, weight, from } = target;
  const source = from ? ` (record ${String(from.reps)} × ${formatWeight(from.weight)} kg)` : '';
  if (weight !== null) return `Cible : battre ${String(reps)} × ${formatWeight(weight)} kg${source}`;
  if (!from) return `Cible : prise de données à ${String(reps)} reps`;
  if (from.reps < reps) return `Cible : PR dès ${String(reps)} × ${formatWeight(from.weight)} kg${source}`;
  return `Cible : prise de données au-dessus de ${formatWeight(from.weight)} kg${source}`;
}

/** Saisie de la série en cours : cible, reps, charge, RPE et validation. */
export function SerieForm({
  serie,
  n,
  recordsAvailable,
  onOpenRecords,
  onRemove,
  onChange,
  onRpe,
  onValidate,
  stopLabel,
  onStop,
}: SerieFormProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const repsId = useId();
  const kgId = useId();
  /** Même chemin que la saisie au clavier (la cible suit les reps). */
  const step = (field: 'reps' | 'kg', dir: 1 | -1): void => {
    const next = field === 'reps' ? stepReps(serie.reps, dir) : stepWeight(serie.kg, dir);
    if (next !== null && next !== serie[field]) onChange(field, next);
  };
  return (
    <section className={styles.form} aria-labelledby="serie-title">
      <div className={styles.serieHead}>
        <h2 id="serie-title" ref={titleRef} tabIndex={-1} className={styles.serieTitle}>
          Série {n}
        </h2>
        <span className={styles.serieActions}>
          {onRemove && (
            <IconButton icon="trash" label={`Supprimer la série ${String(n)}`} onClick={onRemove} />
          )}
          <button
            type="button"
            className={styles.recordsBtn}
            onClick={onOpenRecords}
            disabled={!recordsAvailable}
          >
            <Icon name="table" size={16} />
            Mes records
          </button>
        </span>
      </div>

      <p className={cx(styles.target, serie.target && styles.targetOn)}>
        <span className={styles.dot} aria-hidden="true" />
        {targetText(serie)}
      </p>

      <div className={styles.inputs}>
        <div className={styles.inputBox}>
          <label className={styles.inputLabel} htmlFor={repsId}>
            Reps
          </label>
          <div className={styles.stepRow}>
            <StepButton
              dir="minus"
              label="Retirer une rep"
              onClick={() => {
                step('reps', -1);
              }}
            />
            <input
              id={repsId}
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={serie.reps}
              onChange={(e) => {
                onChange('reps', e.target.value);
              }}
              className={styles.input}
            />
            <StepButton
              dir="plus"
              label="Ajouter une rep"
              onClick={() => {
                step('reps', 1);
              }}
            />
          </div>
        </div>
        <div className={styles.inputBox}>
          <label className={styles.inputLabel} htmlFor={kgId}>
            Poids (kg)
          </label>
          <div className={styles.stepRow}>
            <StepButton
              dir="minus"
              label="Retirer 0,5 kg"
              onClick={() => {
                step('kg', -1);
              }}
            />
            <input
              id={kgId}
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={serie.kg}
              onChange={(e) => {
                onChange('kg', e.target.value);
              }}
              className={styles.input}
            />
            <StepButton
              dir="plus"
              label="Ajouter 0,5 kg"
              onClick={() => {
                step('kg', 1);
              }}
            />
          </div>
        </div>
      </div>

      <span className={styles.inputLabel} id="rpe-label">
        RPE
      </span>
      <div role="radiogroup" aria-labelledby="rpe-label" className={styles.rpes}>
        {RPES.map((r) => (
          <Pill
            key={r}
            selected={serie.rpe === r}
            onSelect={() => {
              onRpe(r);
            }}
          >
            {r}
          </Pill>
        ))}
      </div>

      <div className={styles.spacer} />

      <div className={styles.validateBar}>
        <Button
          variant="accent"
          icon="check"
          fullWidth
          disabled={!canValidate(serie)}
          onClick={() => {
            onValidate();
            // Pas de focus sur un champ (le clavier s'ouvrirait à chaque série) : on reste sur le titre.
            titleRef.current?.focus({ preventScroll: true });
          }}
        >
          Valider la série
        </Button>
      </div>
      {stopLabel && (
        <button type="button" className={styles.stop} onClick={onStop}>
          {stopLabel}
        </button>
      )}
    </section>
  );
}
