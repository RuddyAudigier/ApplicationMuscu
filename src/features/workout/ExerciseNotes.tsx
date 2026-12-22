import { cx, Icon, NoteLines } from '@/ui';
import styles from './WorkoutScreen.module.css';

interface ExerciseNotesProps {
  /** Change avec l'exercice ou la variante : les listes repartent repliées. */
  noteKey: string;
  coachNotes: string;
  /** Réglage de la variante, `''` s'il n'y en a pas, `null` si l'exercice est inconnu. */
  setup: string | null;
  variantName: string;
  canEdit: boolean;
  onEditSetup: () => void;
}

/** Coach + réglage dans une seule carte compacte : une ligne = une puce, liste repliée au-delà de 3. */
export function ExerciseNotes({ noteKey, coachNotes, setup, variantName, canEdit, onEditSetup }: ExerciseNotesProps) {
  if (coachNotes === '' && setup === null) return null;
  return (
    <div className={styles.notes}>
      {coachNotes !== '' && (
        <div className={styles.notesRow}>
          <span className={cx(styles.notesTag, styles.notesTagCoach)}>Coach</span>
          <NoteLines key={noteKey} text={coachNotes} max={3} label="remarques du coach" className={styles.notesText} />
        </div>
      )}
      {setup !== null && (
        <div className={styles.notesRow}>
          <span className={styles.notesTag}>Réglage</span>
          {setup === '' ? (
            <span className={cx(styles.notesText, styles.notesEmpty)}>aucun</span>
          ) : (
            <NoteLines key={noteKey} text={setup} max={3} label="réglage" className={styles.notesText} />
          )}
          <button
            type="button"
            className={styles.notesEdit}
            disabled={!canEdit}
            aria-label={`${setup === '' ? 'Ajouter' : 'Modifier'} le réglage — ${variantName}`}
            onClick={onEditSetup}
          >
            <Icon name={setup === '' ? 'plus' : 'edit'} size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
