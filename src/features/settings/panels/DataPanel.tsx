import { useState } from 'react';
import { useBackend, useResetBackend } from '@/data/queries';
import { useSession } from '@/features/auth';
import { shareFile } from '@/platform/share';
import { Button, ConfirmDialog, useToast } from '@/ui';
import { exportFile } from '../exportData';
import styles from '../SettingsScreen.module.css';

/** Données : source (mock ou Supabase), export de toutes ses données et réinitialisation de la démo. */
export function DataPanel() {
  const backend = useBackend();
  const { user } = useSession();
  const reset = useResetBackend();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportAll = async (): Promise<void> => {
    setExporting(true);
    try {
      const file = await exportFile(backend, user);
      const result = await shareFile(file, { title: 'Mes données MyMuscle', text: 'Export de mes données MyMuscle', dialogTitle: 'Enregistrer mes données' });
      if (result !== 'cancelled') toast.show('Export prêt : toutes tes données sont dans le fichier.', 'success');
    } catch (e) {
      console.error('[export] Export impossible :', e);
      toast.show('Export impossible. Vérifie ta connexion puis réessaie.', 'error');
    } finally {
      setExporting(false);
    }
  };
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
      <p className={styles.text}>
        Exporte tout ce que l’app garde sur toi (séances, records, journal, sommeil…) dans un fichier JSON lisible.
      </p>
      <Button variant="secondary" fullWidth icon="share" loading={exporting} onClick={() => void exportAll()}>
        Exporter mes données
      </Button>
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
