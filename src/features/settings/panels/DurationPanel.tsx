import { useCycleState, useSaveCycleState } from '@/data/queries';
import { cancelPostpone, canCancelPostpone, canSetCycleLength, defaultCycleState, postponeCycle, setCycleLength } from '@/domain/cycles';
import { todayIso } from '@/domain/dates';
import type { CycleState } from '@/domain/model';
import { LENGTH_OPTIONS, nextCycleLine } from '@/features/program';
import { Button, Field, Skeleton, useToast } from '@/ui';
import styles from '../SettingsScreen.module.css';

/**
 * Durée générale des blocs et report du bloc en cours (vacances, maladie), enregistrés à chaque changement.
 * Compte neuf (rien d'enregistré) : « Valider ces réglages » garde les valeurs proposées.
 */
export function DurationPanel() {
  const toast = useToast();
  const query = useCycleState();
  const save = useSaveCycleState();
  const today = todayIso();

  if (query.isPending) return <Skeleton height={160} />;
  if (query.isError) {
    return <p className={styles.warning}>Le cycle n’a pas pu être chargé. Vérifie ta connexion puis rouvre ce réglage.</p>;
  }
  const state = query.data ?? defaultCycleState(today);

  const saveState = (next: CycleState) => {
    save.mutate(next, {
      onError: () => {
        toast.show('Le cycle n’a pas pu être enregistré. Réessaie.', 'error');
      },
    });
  };
  const setLength = (value: string) => {
    const days = Number(value);
    if (days !== state.lengthDays) saveState(setCycleLength(state, today, days));
  };

  return (
    <div className={styles.stack}>
      <Field
        as="select"
        label="Durée des cycles"
        value={String(state.lengthDays)}
        disabled={save.isPending}
        onChange={(e) => { setLength(e.target.value); }}
      >
        {LENGTH_OPTIONS.map((o) => (
          <option key={o.value} value={o.value} disabled={!canSetCycleLength(state, today, Number(o.value))}>
            {o.label}
          </option>
        ))}
      </Field>
      {LENGTH_OPTIONS.some((o) => !canSetCycleLength(state, today, Number(o.value))) && (
        <p className={styles.text}>Durée trop courte pour le bloc en cours : certaines durées sont indisponibles.</p>
      )}
      <p className={styles.callout}>{nextCycleLine(state, today)}</p>
      {query.data === null && (
        <Button
          variant="accent"
          fullWidth
          icon="check"
          loading={save.isPending}
          onClick={() => {
            save.mutate(state, {
              onSuccess: () => { toast.show('Cycles réglés : le cycle A commence aujourd’hui.', 'success'); },
              onError: () => { toast.show('Le cycle n’a pas pu être enregistré. Réessaie.', 'error'); },
            });
          }}
        >
          Valider ces réglages
        </Button>
      )}
      <p className={styles.text}>Une semaine manquée ? Reporte la bascule : seul le bloc en cours est allongé.</p>
      <div className={styles.pair}>
        <Button variant="secondary" disabled={save.isPending} onClick={() => { saveState(postponeCycle(state, today)); }}>
          Reporter d’une semaine
        </Button>
        <Button
          variant="secondary"
          disabled={save.isPending || !canCancelPostpone(state, today)}
          onClick={() => { saveState(cancelPostpone(state, today)); }}
        >
          Annuler le report
        </Button>
      </div>
    </div>
  );
}
