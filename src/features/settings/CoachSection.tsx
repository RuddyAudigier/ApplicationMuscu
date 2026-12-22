import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  useCoachDemo, useCoachLinks, useCoachRole, useEndCoachLink, useJournal, useSetCoachRole, useTracking,
} from '@/data/queries';
import { displayName } from '@/domain/coach';
import { isoToFr } from '@/domain/dates';
import { setTracking, type Tracking } from '@/domain/tracking';
import { useJournalSync } from '@/features/workout';
import { Button, ConfirmDialog, ErrorNotice, Skeleton, Switch, useToast } from '@/ui';
import styles from './SettingsScreen.module.css';

/** Suivis facultatifs : enregistrés sur le compte (journal), donc connus du coach et des autres appareils. */
function TrackingSection() {
  const toast = useToast();
  const journal = useJournal();
  const tracking = useTracking();
  const sync = useJournalSync();
  const [saving, setSaving] = useState(false);
  const change = async (patch: Partial<Tracking>): Promise<void> => {
    setSaving(true);
    const ok = await sync((j) => setTracking(j, patch));
    setSaving(false);
    if (!ok) toast.show('Réglage non enregistré : vérifie ta connexion.', 'error');
  };
  const disabled = !journal.isSuccess || saving;
  return (
    <section aria-labelledby="settings-tracking" className={styles.group}>
      <h2 id="settings-tracking" className={styles.groupTitle}>Suivis</h2>
      <div className={styles.block}>
        <Switch
          label="Suivi du sommeil"
          hint={tracking.sleep
            ? 'Onglet Sommeil, nuits et siestes ; compte dans les bilans.'
            : 'Désactivé : l’onglet Sommeil disparaît et le sommeil sort des bilans. Les nuits déjà saisies sont gardées.'}
          checked={tracking.sleep}
          disabled={disabled}
          onChange={(sleep) => void change({ sleep })}
        />
        <hr className={styles.rule} />
        <Switch
          label="Suivi nutrition"
          hint="Espace Nutrition pour envoyer des captures jour par jour (plusieurs par jour)."
          checked={tracking.nutrition}
          disabled={disabled}
          onChange={(nutrition) => void change({ nutrition })}
        />
      </div>
    </section>
  );
}

/** Coach : rôle « Je suis coach », coach actuel (fin du lien, retrait de l'accord), invitations reçues. */
export function CoachSections() {
  const navigate = useNavigate();
  const toast = useToast();
  const role = useCoachRole();
  const setRole = useSetCoachRole();
  const links = useCoachLinks();
  const end = useEndCoachLink();
  const demo = useCoachDemo();
  const tracking = useTracking();
  const [confirmEnd, setConfirmEnd] = useState(false);

  if (role.isError || links.isError) {
    return (
      <>
        <TrackingSection />
        <ErrorNotice
          message="Partie coach indisponible. Vérifie ta connexion."
          onRetry={() => {
            void role.refetch();
            void links.refetch();
          }}
        />
      </>
    );
  }
  const coach = links.data?.asAthlete.find((l) => l.status === 'active');
  const invites = links.data?.asAthlete.filter((l) => l.status === 'pending') ?? [];

  return (
    <>
      <section aria-labelledby="settings-coach" className={styles.group}>
        <h2 id="settings-coach" className={styles.groupTitle}>Coach</h2>
        <div className={styles.block}>
          <Switch
            label="Je suis coach"
            hint="Ajoute l’onglet Coach pour suivre tes athlètes."
            checked={role.data ?? false}
            disabled={role.isPending || setRole.isPending}
            onChange={(on) => {
              setRole.mutate(on, { onError: (err) => { toast.show(err.message, 'error'); } });
            }}
          />
        </div>
      </section>

      <TrackingSection />

      <section aria-labelledby="settings-my-coach" className={styles.group}>
        <h2 id="settings-my-coach" className={styles.groupTitle}>Mon coach</h2>
        <div className={styles.block}>
          {links.isPending ? <Skeleton height={48} /> : coach ? (
            <>
              <div className={styles.identityRow}>
                <span className={styles.coachAvatar} aria-hidden="true">
                  {displayName(coach.coachName, coach.coachEmail).charAt(0).toUpperCase()}
                </span>
                <span className={styles.identity}>
                  <span className={styles.accountName}>{displayName(coach.coachName, coach.coachEmail)}</span>
                  {coach.consentAt && <span className={styles.accountEmail}>Accord donné le {isoToFr(coach.consentAt.slice(0, 10))}</span>}
                </span>
              </div>
              <p className={styles.text}>
                Il voit tes séances, ton journal, tes records, tes bilans et tes captures nutrition
                {tracking.sleep ? ', ainsi que ton sommeil' : ' (le sommeil déjà enregistré reste lisible par lui)'}, et peut modifier ton programme.
              </p>
              <Button variant="danger" fullWidth loading={end.isPending} onClick={() => { setConfirmEnd(true); }}>
                Mettre fin et retirer mon accord
              </Button>
            </>
          ) : (
            <p className={styles.text}>Aucun coach. Il t’invite avec l’e-mail de ton compte.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="settings-invites" className={styles.group}>
        <h2 id="settings-invites" className={styles.groupTitle}>Invitations reçues</h2>
        <div className={styles.block}>
          {invites.length === 0 && <p className={styles.text}>Aucune invitation en attente.</p>}
          {invites.map((l) => (
            <Button key={l.id} variant="accent" fullWidth onClick={() => { void navigate(`/coach/invitation/${encodeURIComponent(l.id)}`); }}>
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
        </div>
      </section>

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
    </>
  );
}
