import { Segmented, Switch } from '@/ui';
import { SCALE_OPTIONS, type DisplayPreferences } from '../preferences';
import styles from '../SettingsScreen.module.css';

/** Préférences d'affichage : animations et taille du texte (état tenu par l'écran, pour le résumé de la ligne). */
export function DisplayPanel({ prefs, onChange }: { prefs: DisplayPreferences; onChange: (next: DisplayPreferences) => void }) {
  return (
    <div className={styles.stack}>
      <Switch
        label="Réduire les animations"
        checked={prefs.reduceMotion}
        onChange={(reduceMotion) => { onChange({ ...prefs, reduceMotion }); }}
      />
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
