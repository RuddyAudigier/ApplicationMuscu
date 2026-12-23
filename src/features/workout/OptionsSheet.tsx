import { isIsoDate, todayIso } from '@/domain/dates';
import { Button, Field, Sheet } from '@/ui';
import { RestPanel } from './RestPanel';
import styles from './WorkoutScreen.module.css';

interface OptionsSheetProps {
  open: boolean;
  date: string;
  /** Exercice affiché, `null` s'il n'y en a plus. */
  exerciseName: string | null;
  onClose: () => void;
  onDate: (date: string) => void;
  onRemoveExercise: () => void;
  onAbandon: () => void;
}

/** Options de la séance : date, durée de repos, retrait de l'exercice affiché, abandon. */
export function OptionsSheet({ open, date, exerciseName, onClose, onDate, onRemoveExercise, onAbandon }: OptionsSheetProps) {
  const today = todayIso();
  return (
    <Sheet open={open} onClose={onClose} title="Options de la séance">
      <div className={styles.options}>
        <Field
          type="date"
          label="Date de la séance"
          hint="Pour saisir une séance faite un autre jour."
          value={date}
          max={today}
          onChange={(e) => {
            const next = e.target.value;
            // Jamais dans le futur ; un champ vidé garde la date actuelle.
            if (isIsoDate(next) && next <= today) onDate(next);
          }}
        />
        <RestPanel />
        {exerciseName !== null && (
          <Button variant="secondary" icon="trash" fullWidth onClick={onRemoveExercise}>
            {`Retirer ${exerciseName}`}
          </Button>
        )}
        <Button variant="danger" fullWidth onClick={onAbandon}>
          Abandonner la séance
        </Button>
      </div>
    </Sheet>
  );
}
