import { coachBlock } from '@/domain/journal';
import { cx, Icon, NoteLines } from '@/ui';
import styles from './WorkoutScreen.module.css';

/** Texte commun à toutes les variantes, puis celui de la variante en cours. */
export interface NotePair { general: string; own: string }

interface ExerciseNotesProps {
  /** Change avec l'exercice ou la variante : les listes repartent repliées. */
  noteKey: string;
  coach: NotePair;
  /** Réglage commun et de la variante, `null` si l'exercice est inconnu. */
  setup: NotePair | null;
  variantName: string;
  /** Plusieurs variantes : les lignes propres à la variante en cours portent son nom. */
  manyVariants: boolean;
  canEdit: boolean;
  onEditSetup: () => void;
}

/** Coach + réglage dans une seule carte compacte : une ligne = une puce, liste repliée au-delà de 3. */
export function ExerciseNotes({ noteKey, coach, setup, variantName, manyVariants, canEdit, onEditSetup }: ExerciseNotesProps) {
  const coachText = coachBlock(coach.general, coach.own);
  const setupText = setup ? coachBlock(setup.general, setup.own) : null;
  if (coachText === '' && setupText === null) return null;
  /** Avec plusieurs variantes, le texte propre à la variante en cours porte sa pastille. */
  const lines = ({ general, own }: NotePair) =>
    manyVariants ? { text: general, tagged: { tag: variantName, text: own } } : { text: coachBlock(general, own) };
  return (
    <div className={styles.notes}>
      {coachText !== '' && (
        <div className={styles.notesRow}>
          <span className={cx(styles.notesTag, styles.notesTagCoach)}>Coach</span>
          <NoteLines key={noteKey} {...lines(coach)} max={3} label="remarques du coach" className={styles.notesText} />
        </div>
      )}
      {setup && setupText !== null && (
        <div className={styles.notesRow}>
          <span className={styles.notesTag}>Réglage</span>
          {setupText === '' ? (
            <span className={cx(styles.notesText, styles.notesEmpty)}>aucun</span>
          ) : (
            <NoteLines key={noteKey} {...lines(setup)} max={3} label="réglage" className={styles.notesText} />
          )}
          <button
            type="button"
            className={styles.notesEdit}
            disabled={!canEdit}
            aria-label={`${setupText === '' ? 'Ajouter' : 'Modifier'} le réglage — ${variantName}`}
            onClick={onEditSetup}
          >
            <Icon name={setupText === '' ? 'plus' : 'edit'} size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
