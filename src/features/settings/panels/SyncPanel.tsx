import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { archiveCount, flush, queryKeys, queueKeysFor, resendArchived, useBackend, useOfflineQueueStatus } from '@/data/queries';
import { plural } from '@/domain/text';
import { Button, useToast } from '@/ui';
import { safeStorage, syncMessage } from '../settingsModel';
import styles from '../SettingsScreen.module.css';

/** File hors ligne : séries en attente, renvoi manuel et archives. */
export function SyncPanel() {
  const { performances, kind } = useBackend();
  const keys = queueKeysFor(kind);
  const client = useQueryClient();
  const toast = useToast();
  const status = useOfflineQueueStatus();
  const [syncing, setSyncing] = useState(false);
  // Détail des archives (le statut les additionne) ; relu à chaque rendu, donc à chaque changement de statut.
  const storage = safeStorage();
  const archived = storage ? archiveCount(storage, keys.failed) : 0;
  const corruptArchived = storage ? archiveCount(storage, keys.corrupt) : 0;

  const sync = async () => {
    setSyncing(true);
    try {
      const { text, kind } = syncMessage(await flush(performances, undefined, keys));
      toast.show(text, kind);
    } catch (e) {
      console.error('[offline] Synchronisation manuelle impossible :', e);
      // Le flush a pu s'arrêter après des envois réussis : on ne connaît pas le décompte exact.
      toast.show(
        'La synchronisation s’est interrompue (stockage de l’appareil). Une partie a pu être envoyée ; le reste est conservé.',
        'error',
      );
    } finally {
      // Toujours recharger : même un flush interrompu peut avoir écrit côté serveur.
      void client.invalidateQueries({ queryKey: queryKeys.performances });
      setSyncing(false);
    }
  };

  const resend = () => {
    try {
      const n = resendArchived(undefined, keys);
      toast.show(n > 0 ? `${plural(n, 'lot remis', 'lots remis')} en file d’envoi.` : 'Aucun lot à renvoyer.', n > 0 ? 'success' : 'info');
    } catch (e) {
      console.error('[offline] Remise en file impossible :', e);
      toast.show('Les éléments archivés n’ont pas pu être remis en file (stockage de l’appareil).', 'error');
    }
  };

  return (
    <div className={styles.stack}>
      <p className={styles.text}>
        Une série validée sans réseau reste sur le téléphone, puis part toute seule au retour du réseau.
      </p>
      {!status.corrupt && (
        <p className={styles.row}>
          <span className={styles.big}>{String(status.pending)}</span>
          <span className={styles.text}>
            {status.pending === 0
              ? 'Aucune donnée en attente.'
              : `${plural(status.pending, 'lot', 'lots')} en attente d’envoi.`}
          </span>
        </p>
      )}
      {status.corrupt && (
        <p className={styles.warning}>
          La file d’attente est illisible : elle est conservée telle quelle et rien n’est envoyé. Les séries qu’elle
          contient ne peuvent pas être récupérées automatiquement.
        </p>
      )}
      {status.blocked && (
        <p className={styles.warning}>
          Envoi bloqué : le serveur refuse pour l’instant ({status.lastError}). Rien n’est perdu, les données restent en
          attente sur cet appareil ; réessaie plus tard.
        </p>
      )}
      {archived > 0 && (
        <p className={styles.warning}>
          {plural(archived, 'élément archivé', 'éléments archivés')} à vérifier (refusés ou incertains). Ils
          sont conservés sur cet appareil et ne sont pas renvoyés automatiquement : un envoi incertain a pu être
          enregistré malgré tout. Vérifie tes records et ressaisis ce qui manque.
        </p>
      )}
      {corruptArchived > 0 && (
        <p className={styles.warning}>
          {plural(corruptArchived, 'sauvegarde illisible', 'sauvegardes illisibles')} de l’ancienne file, conservée
          telle quelle : son contenu ne peut pas être relu automatiquement.
        </p>
      )}
      {archived > 0 && (
        <Button variant="secondary" fullWidth onClick={resend}>
          Renvoyer les éléments archivés
        </Button>
      )}
      <Button
        variant="accent"
        fullWidth
        loading={syncing}
        disabled={status.pending === 0 || status.corrupt}
        onClick={() => { void sync(); }}
      >
        Synchroniser
      </Button>
    </div>
  );
}
