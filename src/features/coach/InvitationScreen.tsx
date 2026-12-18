import { useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useCoachLinks, useRespondInvite } from '@/data/queries';
import { displayName, inviteDaysLeft } from '@/domain/coach';
import { plural } from '@/domain/text';
import { Button, buttonClasses, EmptyState, ErrorNotice, PageHeader, SectionTitle, Skeleton, useToast } from '@/ui';
import styles from './Coach.module.css';

/** `/coach/invitation/:linkId` : l'athlète voit ce que le coach verra, consent explicitement, accepte ou refuse. */
export function InvitationScreen() {
  const { linkId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const consentId = useId();
  const links = useCoachLinks();
  const respond = useRespondInvite();
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const link = links.data?.asAthlete.find((l) => l.id === linkId && l.status === 'pending');
  const current = links.data?.asAthlete.find((l) => l.status === 'active');

  const answer = (accept: boolean): void => {
    if (!link) return;
    if (accept && !consent) {
      setError('Coche la case pour donner ton accord.');
      return;
    }
    setError(null);
    respond.mutate({ linkId: link.id, accept, consent }, {
      onSuccess: () => {
        toast.show(accept ? 'Invitation acceptée : ton coach voit maintenant tes séances.' : 'Invitation refusée.', 'success');
        void navigate('/', { replace: true });
      },
      onError: (err) => { setError(err.message); },
    });
  };

  return (
    <div className={styles.screen}>
      <PageHeader title="Invitation" onBack={() => { void navigate('/'); }} />

      {links.isPending && <Skeleton height={200} />}
      {links.isError && <ErrorNotice message="Impossible de charger l’invitation." onRetry={() => void links.refetch()} />}
      {links.isSuccess && !link && (
        <EmptyState
          icon="mail"
          title="Invitation introuvable"
          message="Elle a peut-être expiré (14 jours), été annulée ou déjà traitée."
          action={<Link to="/" className={buttonClasses('accent')}>Accueil</Link>}
        />
      )}

      {link && (
        <>
          <div className={styles.hero}>
            <span className={styles.avatar} aria-hidden="true">
              {displayName(link.coachName, link.coachEmail).charAt(0).toUpperCase()}
            </span>
            <div className={styles.heroText}>
              <p className={styles.heroName}>{displayName(link.coachName, link.coachEmail)} veut te coacher</p>
              <span className={styles.muted}>
                {link.coachEmail} · encore {plural(inviteDaysLeft(link, new Date()), 'jour', 'jours')} pour répondre
              </span>
            </div>
          </div>

          {current && (
            <p className={styles.text} role="alert">
              Tu as déjà un coach ({displayName(current.coachName, current.coachEmail)}). Mets fin à ce lien dans Réglages, Coach, avant
              d’accepter.
            </p>
          )}

          <section className={styles.section} aria-labelledby="invite-sees">
            <SectionTitle id="invite-sees">Ce que ton coach verra</SectionTitle>
            <ul className={styles.bullets}>
              <li>Ton programme, tes séances, séries et records, tes comptes rendus et bilans de bloc.</li>
              <li>Ton journal : énergie, ressentis, état général, notes de bloc.</li>
              <li><strong>Ton sommeil et tes siestes</strong> (données de santé).</li>
              <li>Tout l’historique, pas seulement ce qui viendra.</li>
            </ul>
          </section>

          <section className={styles.section} aria-labelledby="invite-does">
            <SectionTitle id="invite-does">Ce qu’il pourra faire</SectionTitle>
            <ul className={styles.bullets}>
              <li>Modifier ton programme (séances, exercices). Si vous modifiez la même séance en même temps, la dernière version enregistrée gagne.</li>
              <li>Il ne modifie ni tes séries, ni ton journal, ni ton sommeil, ni ton cycle.</li>
              <li>Ses notes privées sur toi ne te sont pas visibles.</li>
            </ul>
          </section>

          <section className={styles.section} aria-labelledby="invite-end">
            <SectionTitle id="invite-end">Et ensuite</SectionTitle>
            <p className={styles.text}>
              Tu peux mettre fin au lien quand tu veux (Réglages, Coach) : son accès est coupé aussitôt. Un seul coach à la fois.
              Détails dans la <Link to="/confidentialite">politique de confidentialité</Link>.
            </p>
          </section>

          <div className={styles.consent}>
            <input
              id={consentId}
              type="checkbox"
              checked={consent}
              onChange={(e) => { setConsent(e.target.checked); }}
            />
            <label htmlFor={consentId}>
              J’accepte que {displayName(link.coachName, link.coachEmail)} accède à mes données d’entraînement et à mes données de
              santé (sommeil, énergie, ressentis). Je peux retirer cet accord à tout moment.
            </label>
          </div>

          {error && <p className={styles.text} role="alert">{error}</p>}

          <div className={styles.actions}>
            <Button variant="accent" size="lg" fullWidth loading={respond.isPending} disabled={current !== undefined} onClick={() => { answer(true); }}>
              Accepter
            </Button>
            <Button variant="secondary" fullWidth disabled={respond.isPending} onClick={() => { answer(false); }}>
              Refuser
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
