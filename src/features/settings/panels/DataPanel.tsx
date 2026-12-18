import { useState } from 'react';
import { useBackend, useResetBackend } from '@/data/queries';
import { Button, ConfirmDialog, useToast } from '@/ui';
import styles from '../SettingsScreen.module.css';

/** Données : source (mock ou Supabase) et réinitialisation des données de démo. */
export function DataPanel() {
  const backend = useBackend();
  const reset = useResetBackend();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const isMock = backend.kind === 'mock';

  const confirm = () => {
    setConfirming(false);
    reset.mutate(undefined, {
      onSuccess: () => {
        // La file hors-ligne vient d'être vidée par le reset : relance la lecture du statut (même onglet).
        window.dispatchEvent(new StorageEvent('storage'));
        toast.show('Données de démo réinitialisées.', 'success');
      },
      onError: () => { toast.show('La réinitialisation a échoué. Les données n’ont pas changé.', 'error'); },
    });
  };

  return (
    <div className={styles.stack}>
      <p className={styles.row}>
        <span className={styles.badge}>{isMock ? 'Mock' : 'Supabase'}</span>
        <span className={styles.text}>
          {isMock
            ? 'Mode démo : données fictives stockées sur cet appareil uniquement.'
            : 'Données synchronisées avec Supabase.'}
        </span>
      </p>
      {isMock && (
        <Button variant="danger" fullWidth loading={reset.isPending} onClick={() => { setConfirming(true); }}>
          Réinitialiser les données de démo
        </Button>
      )}
      <ConfirmDialog
        open={confirming}
        title="Réinitialiser les données de démo ?"
        message="Séances, exercices et performances de démo reviennent à leur état initial, et la file hors-ligne (lots en attente et archives) est vidée. Ce que tu as saisi en mode démo sera perdu."
        confirmLabel="Réinitialiser"
        danger
        onConfirm={confirm}
        onCancel={() => { setConfirming(false); }}
      />
    </div>
  );
}
