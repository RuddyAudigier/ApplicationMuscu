import { useId } from 'react';
import { Segmented } from '@/ui';
import type { DisplayPreferences, FontScale } from '../preferences';
import styles from '../SettingsScreen.module.css';

export const SCALE_OPTIONS: { value: FontScale; label: string }[] = [
  { value: '100', label: 'Normal' },
  { value: '110', label: 'Grand' },
  { value: '120', label: 'Très grand' },
];

/** Préférences d'affichage : animations et taille du texte (état tenu par l'écran, pour le résumé de la ligne). */
export function DisplayPanel({ prefs, onChange }: { prefs: DisplayPreferences; onChange: (next: DisplayPreferences) => void }) {
  const motionId = useId();
  return (
    <div className={styles.stack}>
      <div className={styles.row}>
        <span className={styles.label} id={motionId}>Réduire les animations</span>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.reduceMotion}
          aria-labelledby={motionId}
          className={styles.switch}
          onClick={() => { onChange({ ...prefs, reduceMotion: !prefs.reduceMotion }); }}
        >
          <span className={styles.knob} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.field}>
        <span className={styles.label}>Taille du texte</span>
        <Segmented
          label="Taille du texte"
          options={SCALE_OPTIONS}
          value={prefs.fontScale}
          onChange={(fontScale) => { onChange({ ...prefs, fontScale }); }}
          className={styles.segmented}
        />
      </div>
      <p className={styles.preview} data-scale={prefs.fontScale}>Aperçu : 8 × 52,5 kg · RPE 9</p>
    </div>
  );
}
