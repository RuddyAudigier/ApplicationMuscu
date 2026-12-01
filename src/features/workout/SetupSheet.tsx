import { useState } from 'react';
import { Button, Field, Sheet } from '@/ui';
import styles from './WorkoutScreen.module.css';

export interface SetupSheetProps {
  open: boolean;
  onClose: () => void;
  /** « Développé couché · Classique » */
  title: string;
  initial: string;
  onSave: (text: string) => void;
}

/** Remarque de standardisation d'une variante (réglage gardé d'une séance à l'autre). */
export function SetupSheet({ open, onClose, title, initial, onSave }: SetupSheetProps) {
  const [text, setText] = useState(initial);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Réglage"
      footer={
        <Button
          variant="accent"
          size="lg"
          fullWidth
          onClick={() => {
            onSave(text);
          }}
        >
          Enregistrer
        </Button>
      }
    >
      <div className={styles.options}>
        <p className={styles.muted}>{title}</p>
        <Field
          as="textarea"
          label="Réglage de la variante"
          hint="Gardé d’une séance à l’autre (ex. banc cran 3, poulie à 9)."
          rows={2}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
      </div>
    </Sheet>
  );
}
