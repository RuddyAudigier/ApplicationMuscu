import { cx, Field, Icon } from '@/ui';
import styles from './WorkoutScreen.module.css';

interface MoodSectionProps {
  mood: string;
  open: boolean;
  onToggle: () => void;
  onChange: (mood: string) => void;
}

/** État général de la séance : replié sur sa première ligne, déplié pour écrire. */
export function MoodSection({ mood, open, onToggle, onChange }: MoodSectionProps) {
  const firstLine = mood.split('\n').find((l) => l.trim() !== '')?.trim() ?? '';
  return (
    <section className={styles.mood}>
      <button type="button" className={styles.moodToggle} aria-expanded={open} onClick={onToggle}>
        <span className={styles.moodLabel}>{firstLine === '' ? 'Ajouter ton état général' : firstLine}</span>
        <Icon name="chevron" size={16} className={cx(styles.chev, open && styles.chevOpen)} />
      </button>
      {open && (
        <Field
          as="textarea"
          label="État général"
          rows={3}
          value={mood}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        />
      )}
    </section>
  );
}
