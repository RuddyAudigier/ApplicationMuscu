import { useState } from 'react';
import { useUpdateExercise } from '@/data/queries';
import type { Exercise, Variant } from '@/domain/model';
import { normalizeSearch } from '@/domain/names';
import { draftWith, newVariant, variantLabel, variantNameError } from '@/domain/variants';
import { Button, Field, Sheet } from '@/ui';

const OFFLINE = 'Variante non créée : vérifie ta connexion. Ta série reste saisie.';

/**
 * Nouvelle variante créée en pleine séance : ajoutée à l'exercice (records séparés),
 * puis choisie pour la série en cours.
 */
export function NewVariantSheet({
  exercise, onClose, onCreated,
}: {
  exercise: Exercise; onClose: () => void; onCreated: (v: Variant) => void;
}) {
  const update = useUpdateExercise(exercise.id);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const create = (): void => {
    if (update.isPending) return;
    const problem = variantNameError(name, exercise.variants);
    setError(problem);
    if (problem) return;
    const wanted = name.trim();
    update.mutate(
      { id: exercise.id, draft: draftWith(exercise, [...exercise.variants, newVariant(exercise, wanted)]) },
      {
        onSuccess: (saved) => {
          // L'exercice renvoyé porte l'id réel de la variante.
          const key = normalizeSearch(variantLabel(wanted));
          const created = saved.variants.find((v) => normalizeSearch(variantLabel(v.name)) === key);
          if (created) onCreated(created);
          onClose();
        },
        onError: () => {
          setError(OFFLINE);
        },
      },
    );
  };

  return (
    <Sheet open onClose={onClose} title={`Nouvelle variante · ${exercise.name}`}>
      <form
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <Field
          label="Nom de la variante"
          placeholder="Ex. Pause 2 s, Prise serrée, Haltères"
          hint="Records séparés. Elle reste ensuite dans la fiche de l’exercice."
          value={name}
          maxLength={60}
          error={error ?? undefined}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
        <Button type="submit" variant="accent" size="lg" fullWidth loading={update.isPending}>
          Créer et utiliser
        </Button>
      </form>
    </Sheet>
  );
}
