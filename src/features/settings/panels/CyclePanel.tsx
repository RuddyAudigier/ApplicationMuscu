import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { useCycleState, useSaveCycleState } from '@/data/queries';
import { currentBlock, defaultCycleState } from '@/domain/cycles';
import { compareIso, todayIso } from '@/domain/dates';
import type { CycleId, CycleState } from '@/domain/model';
import { Button, Field, Segmented, Skeleton, useToast } from '@/ui';
import styles from '../SettingsScreen.module.css';

const CYCLE_OPTIONS: { value: CycleId; label: string }[] = [
  { value: 'A', label: 'Cycle A' },
  { value: 'B', label: 'Cycle B' },
];

/** Correction du cycle en cours (A ou B) et de sa date de début ; un changement annule le report. */
function CycleForm({ initial }: { initial: CycleState }) {
  const toast = useToast();
  const save = useSaveCycleState();
  const [current, setCurrent] = useState<CycleId>(initial.current);
  const [startedOn, setStartedOn] = useState(initial.startedOn);
  const [error, setError] = useState<string | undefined>();
  const today = todayIso();

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!startedOn) {
      setError('Choisis une date de début.');
      return;
    }
    if (compareIso(startedOn, today) > 0) {
      setError('La date de début ne peut pas être dans le futur.');
      return;
    }
    setError(undefined);
    const changed = current !== initial.current || startedOn !== initial.startedOn;
    save.mutate({ ...initial, current, startedOn, extraDays: changed ? 0 : initial.extraDays }, {
      onSuccess: () => { toast.show('Cycle enregistré.', 'success'); },
      onError: () => { toast.show('Le cycle n’a pas pu être enregistré. Réessaie.', 'error'); },
    });
  };

  return (
    <form className={styles.stack} onSubmit={submit} noValidate>
      <p className={styles.text}>Corrige ici le cycle en cours si l’appli s’est trompée.</p>
      <Segmented label="Cycle courant" options={CYCLE_OPTIONS} value={current} onChange={setCurrent} className={styles.segmented} />
      <Field
        label="Début du cycle"
        type="date"
        value={startedOn}
        max={today}
        error={error}
        onChange={(e) => { setStartedOn(e.target.value); }}
      />
      <Button type="submit" variant="accent" fullWidth loading={save.isPending}>
        Enregistrer le cycle
      </Button>
    </form>
  );
}

/** Cycle en cours : formulaire une fois l'état réel lu, jamais sur des valeurs par défaut. */
export function CyclePanel() {
  const query = useCycleState();
  let body: ReactNode;
  if (query.isPending) body = <Skeleton height={180} />;
  else if (query.isError) {
    // Pas de formulaire sur des valeurs par défaut : il écraserait l'état réel (durée prolongée…).
    body = <p className={styles.warning}>Le cycle n’a pas pu être chargé. Vérifie ta connexion puis rouvre ce réglage.</p>;
  } else {
    // Bloc réel d'aujourd'hui : un état stocké périmé (bascule automatique passée) n'est pas reproposé tel quel.
    const today = todayIso();
    body = <CycleForm initial={currentBlock(query.data ?? defaultCycleState(today), today)} />;
  }
  return body;
}
