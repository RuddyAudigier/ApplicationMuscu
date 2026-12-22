import { useState } from 'react';
import { useNavigate } from 'react-router';
import { queueKeysFor, queueStatus, useBackend } from '@/data/queries';
import { plural } from '@/domain/text';
import { useSession } from '@/features/auth';
import { Button, useConfirm, useToast } from '@/ui';
import styles from './SettingsScreen.module.css';

/** Carte du compte : initiale, prénom, e-mail ; mot de passe et déconnexion (avertit si des séries attendent l'envoi). */
export function AccountCard() {
  const { user, signOut } = useSession();
  const { kind } = useBackend();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const leave = async (): Promise<void> => {
    const queue = queueStatus(undefined, queueKeysFor(kind));
    const waiting = queue.pending + queue.failed;
    const ok = await confirm({
      title: 'Se déconnecter ?',
      message: waiting > 0
        ? `${plural(waiting, 'séance')} pas encore envoyée${waiting > 1 ? 's' : ''} ser${waiting > 1 ? 'ont' : 'a'} perdue${waiting > 1 ? 's' : ''}. Reconnecte-toi au réseau et synchronise d’abord si possible.`
        : 'La séance en cours et les réglages de cet appareil liés au compte seront effacés. Tes données restent sur ton compte.',
      confirmLabel: 'Se déconnecter',
      danger: waiting > 0,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await signOut();
    } catch {
      toast.show('Déconnexion impossible. Vérifie ta connexion puis réessaie.', 'error');
      setBusy(false);
    }
  };

  const name = user?.name || 'Athlète';
  return (
    <section aria-label="Compte" className={styles.account}>
      <div className={styles.identityRow}>
        <span className={styles.avatar} aria-hidden="true">{(user?.name || user?.email || '?').charAt(0).toUpperCase()}</span>
        <span className={styles.identity}>
          <span className={styles.accountName}>{name}</span>
          <span className={styles.accountEmail}>{user?.email}</span>
        </span>
      </div>
      <div className={styles.accountActions}>
        <Button variant="secondary" icon="lock" onClick={() => { void navigate('/nouveau-mot-de-passe'); }}>
          Mot de passe
        </Button>
        <Button variant="dangerGhost" icon="logout" loading={busy} onClick={() => void leave()}>
          Se déconnecter
        </Button>
      </div>
    </section>
  );
}
