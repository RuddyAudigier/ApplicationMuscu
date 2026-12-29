import { useState } from 'react';
import { Button, Field, Sheet } from '@/ui';
import styles from './WorkoutScreen.module.css';

export interface SetupSheetProps {
  open: boolean;
  onClose: () => void;
  /** « Développé couché · Classique » */
  title: string;
  /** Variante en cours (« Pause ») ; `null` si l'exercice n'a qu'une variante : un seul champ. */
  variantName: string | null;
  /** Réglage commun à toutes les variantes (une seule variante : tout le réglage). */
  initialGeneral: string;
  /** Réglage propre à la variante en cours (`''` avec une seule variante). */
  initialVariant: string;
  /** Une seule variante : `variant` vaut `''`, l'ancien réglage de la variante passe dans le commun. */
  onSave: (general: string, variant: string) => void;
}

/**
 * Remarques de standardisation (réglages gardés d'une séance à l'autre) : le réglage commun à toutes
 * les variantes et celui de la variante en cours, côte à côte pour tout voir d'un coup.
 */
export function SetupSheet({ open, onClose, title, variantName, initialGeneral, initialVariant, onSave }: SetupSheetProps) {
  const [general, setGeneral] = useState(initialGeneral);
  const [variant, setVariant] = useState(initialVariant);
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
            onSave(general, variantName === null ? '' : variant);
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
          label={variantName === null ? 'Réglage' : 'Toutes les variantes'}
          hint="Gardé d’une séance à l’autre. Une ligne par réglage."
          placeholder="Banc cran 3, rack à 8…"
          rows={variantName === null ? 3 : 2}
          value={general}
          onChange={(e) => {
            setGeneral(e.target.value);
          }}
        />
        {variantName !== null && (
          <Field
            as="textarea"
            label={`Seulement « ${variantName} »`}
            hint="Affiché après le réglage commun, avec cette variante seulement."
            placeholder="Poulie à 9…"
            rows={2}
            value={variant}
            onChange={(e) => {
              setVariant(e.target.value);
            }}
          />
        )}
      </div>
    </Sheet>
  );
}
