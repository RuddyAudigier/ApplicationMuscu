import { Button, IconButton, ProgressRing } from '@/ui';
import styles from './WorkoutScreen.module.css';

interface WorkoutHeaderProps {
  title: string;
  /** « Exercice 2 sur 5 » ; `null` sans exercice (l'anneau est alors masqué aussi). */
  step: string | null;
  done: number;
  planned: number;
  finishing: boolean;
  canFinish: boolean;
  onBack: () => void;
  onOptions: () => void;
  onFinish: () => void;
}

/** En-tête de la séance, sur une seule ligne : retour, anneau, nom et étape, options, « Terminer ». */
export function WorkoutHeader({ title, step, done, planned, finishing, canFinish, onBack, onOptions, onFinish }: WorkoutHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.headerRow}>
        <IconButton icon="back" label="Retour" variant="surface" onClick={onBack} />
        {step !== null && planned > 0 && (
          <ProgressRing
            className={styles.headRing}
            label={`Séries faites : ${String(done)} sur ${String(planned)}`}
            value={done}
            max={planned}
          />
        )}
        <span className={styles.headText}>
          <span className={styles.session}>{title}</span>
          {step !== null && <span className={styles.step}>{step}</span>}
        </span>
        <IconButton icon="more" label="Options de la séance" onClick={onOptions} />
        <Button className={styles.finish} variant="secondary" loading={finishing} disabled={!canFinish} onClick={onFinish}>
          Terminer
        </Button>
      </div>
    </header>
  );
}
