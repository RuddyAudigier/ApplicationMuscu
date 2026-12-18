import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCoachDemo, useCoachLinks, useCoachRole, useEndCoachLink, useSetCoachRole } from '@/data/queries';
import { displayName } from '@/domain/coach';
import { isoToShortFr } from '@/domain/dates';
import { Button, ConfirmDialog, ErrorNotice, Skeleton, Switch, useToast } from '@/ui';
import styles from '../SettingsScreen.module.css';

/** Coach : rôle « Je suis coach », coach actuel (fin du lien, retrait du consentement), invitations reçues. */
export function CoachPanel({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const role = useCoachRole();
  const setRole = useSetCoachRole();
  const links = useCoachLinks();
  const end = useEndCoachLink();
  const demo = useCoachDemo();
  const [confirmEnd, setConfirmEnd] = useState(false);

  if (role.isPending || links.isPending) return <Skeleton height={120} />;
  if (role.isError || links.isError) {
    return (
      <ErrorNotice
        message="Partie coach indisponible. Vérifie ta connexion."
        onRetry={() => {
          void role.refetch();
          void links.refetch();
        }}
      />
    );
  }

  const coach = links.data.asAthlete.find((l) => l.status === 'active');
  const invites = links.data.asAthlete.filter((l) => l.status === 'pending');
  const go = (to: string) => {
    onDone();
    void navigate(to);
  };

  return (
    <div className={styles.stack}>
      <Switch
        label="Je suis coach"
        checked={role.data}
        onChange={(on) => {
          setRole.mutate(on, { onError: (err) => { toast.show(err.message, 'error'); } });
        }}
      />
      <p className={styles.text}>
        Un coach invite des athlètes et suit leurs séances depuis l’espace coach. Ton propre entraînement ne change pas.
      </p>
      {role.data && (
        <Button variant="secondary" fullWidth onClick={() => { go('/coach'); }}>
          Ouvrir l’espace coach
        </Button>
      )}

      <h3 className={styles.text}><strong>Mon coach</strong></h3>
      {coach ? (
        <>
          <p className={styles.text}>
            <strong>{displayName(coach.coachName, coach.coachEmail)}</strong> ({coach.coachEmail}) voit ton entraînement, ton journal et
            ton sommeil{coach.consentAt ? `, avec ton accord du ${isoToShortFr(coach.consentAt.slice(0, 10))}` : ''}. Il peut modifier ton
            programme.
          </p>
          <Button variant="danger" fullWidth loading={end.isPending} onClick={() => { setConfirmEnd(true); }}>
            Mettre fin et retirer mon accord
          </Button>
        </>
      ) : (
        <p className={styles.text}>Aucun coach.</p>
      )}

      {invites.map((l) => (
        <Button key={l.id} variant="accent" fullWidth onClick={() => { go(`/coach/invitation/${encodeURIComponent(l.id)}`); }}>
          Invitation de {displayName(l.coachName, l.coachEmail)}
        </Button>
      ))}

      {demo && (
        <Button
          variant="ghost"
          fullWidth
          onClick={() => {
            void demo.receiveInvite().then(() => links.refetch()).then(() => { toast.show('Invitation de démo reçue.', 'success'); });
          }}
        >
          Démo : recevoir une invitation
        </Button>
      )}

      <ConfirmDialog
        open={confirmEnd}
        title="Mettre fin au coaching ?"
        message="Ton coach perd aussitôt l’accès à tes données. Ses modifications de ton programme restent."
        confirmLabel="Mettre fin"
        danger
        onCancel={() => { setConfirmEnd(false); }}
        onConfirm={() => {
          setConfirmEnd(false);
          if (!coach) return;
          end.mutate(coach.id, {
            onSuccess: () => { toast.show('Coaching terminé : ton coach n’a plus accès à tes données.', 'success'); },
            onError: (err) => { toast.show(err.message, 'error'); },
          });
        }}
      />
    </div>
  );
}
