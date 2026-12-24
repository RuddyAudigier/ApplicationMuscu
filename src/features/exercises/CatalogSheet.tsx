import { useMemo, useState } from 'react';
import { ownedNames } from '@/domain/exerciseCatalog';
import type { Exercise } from '@/domain/model';
import { plural } from '@/domain/text';
import { Button, ErrorNotice, Sheet, useToast } from '@/ui';
import { CatalogPicker } from './CatalogPicker';
import { addLabel, pendingFromCatalog, useAddFromCatalog } from './useAddFromCatalog';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Exercices du compte : ceux de la base déjà présents sont grisés. */
  exercises: Exercise[];
}

/** Exercices › Ajouter exo base : cocher des exercices de la base et les copier dans le compte. */
export function CatalogSheet({ open, onClose, exercises }: Props) {
  const toast = useToast();
  const { add, pending } = useAddFromCatalog();
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const owned = useMemo(() => ownedNames(exercises), [exercises]);
  const toAdd = pendingFromCatalog(selected, owned);

  const close = (): void => {
    setSelected(new Set());
    setError(null);
    onClose();
  };

  const submit = (): void => {
    setError(null);
    add(toAdd, (o) => {
      if (o.ok) {
        toast.show(`${plural(o.added, 'exercice ajouté', 'exercices ajoutés')}.`, 'success');
        close();
      } else {
        setError(o.message);
      }
    });
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Ajouter depuis la base"
      footer={
        <Button variant="accent" size="lg" fullWidth loading={pending} disabled={toAdd.length === 0} onClick={submit}>
          {addLabel(toAdd.length, 'Coche des exercices')}
        </Button>
      }
    >
      {error && <ErrorNotice message={error} onRetry={submit} />}
      <CatalogPicker owned={owned} selected={selected} onChange={setSelected} />
    </Sheet>
  );
}
