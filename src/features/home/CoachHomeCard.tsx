import { Link } from 'react-router';
import { useCoachLinks } from '@/data/queries';
import { displayName } from '@/domain/coach';
import { plural } from '@/domain/text';
import { cx, Icon } from '@/ui';
import styles from './HomeScreen.module.css';

/** Invitation d'un coach reçue : en haut de l'accueil, relue à chaque ouverture (pas de notification). */
export function CoachInviteCard() {
  const links = useCoachLinks();
  const invites = links.data?.asAthlete.filter((l) => l.status === 'pending') ?? [];
  const invite = invites[0];
  return (
    <>
      {invite && (
        <Link to={`/coach/invitation/${encodeURIComponent(invite.id)}`} className={cx(styles.review, styles.reviewAccent)}>
          <span className={styles.reportTitles}>
            <span className={styles.reportKicker}>
              {invites.length > 1 ? plural(invites.length, 'invitation', 'invitations') : 'Invitation'} d’un coach
            </span>
            <span className={styles.reportName}>{displayName(invite.coachName, invite.coachEmail)} veut te coacher</span>
          </span>
          <span className={styles.reportMeta}><Icon name="chevron" size={18} /></span>
        </Link>
      )}
    </>
  );
}
