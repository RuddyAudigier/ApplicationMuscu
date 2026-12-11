import { energyLevel, ENERGY_MAX } from '@/domain/journal';
import { cx } from '@/ui';
import styles from './EnergyMeter.module.css';

export interface EnergyMeterProps {
  /** Nom de l'exercice (noms accessibles : « Énergie 7 sur 10 — Squat »). */
  exercise: string;
  value: number | null;
  onChange: (value: number | null) => void;
  /** Séparée de la rangée au-dessus par un filet et plus d'espace (écran de séance). */
  spaced?: boolean;
  /** Rappel de l'échelle sous la pile. */
  hint?: boolean;
  /** Écran de séance : rappel en petit à côté du titre, pile moins haute (place pour la saisie). */
  compact?: boolean;
}

const LEVELS = Array.from({ length: ENERGY_MAX }, (_, i) => i + 1);

/** Pile d'énergie de 1 à 10 : toucher un segment fixe la valeur, retoucher la valeur l'efface. */
export function EnergyMeter({ exercise, value, onChange, spaced = false, hint = false, compact = false }: EnergyMeterProps) {
  const level = value === null ? null : energyLevel(value);
  return (
    <div className={cx(styles.meter, spaced && styles.spaced, compact && styles.compact)}>
      <div className={styles.head}>
        <span className={styles.caption}>
          Mon énergie
          {compact && <span className={styles.inlineHint}> · 10 je PR · 1 proche blessure</span>}
        </span>
        <span className={cx(styles.value, level && styles[level])} aria-live="polite">
          {value === null ? '—' : `${String(value)}/${String(ENERGY_MAX)}`}
        </span>
      </div>
      <div role="group" aria-label={`Énergie — ${exercise}`} className={cx(styles.pile, level && styles[level])}>
        {LEVELS.map((n) => (
          <button
            key={n}
            type="button"
            className={cx(styles.segment, value !== null && n <= value && styles.on)}
            aria-label={`Énergie ${String(n)} sur ${String(ENERGY_MAX)}`}
            aria-pressed={value === n}
            onClick={() => {
              onChange(value === n ? null : n);
            }}
          />
        ))}
      </div>
      {hint && !compact && value === null && <p className={styles.hint}>10 : je vais forcément PR · 1 : faible, proche de la blessure</p>}
    </div>
  );
}
