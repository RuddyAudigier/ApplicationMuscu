import { Link } from 'react-router';
import { useCoachLinks, useCoachRole } from '@/data/queries';
import { displayName } from '@/domain/coach';
import { plural } from '@/domain/text';
import { cx, Icon } from '@/ui';
import styles from './HomeScreen.module.css';

/**
 * Partie coach sur l'accueil : invitation reçue (relue à chaque ouverture, pas de notification),
 * et accès à l'espace coach pour un compte coach. Rien pour un athlète sans invitation.
 */
export function CoachHomeCard() {
  const links = useCoachLinks();
  const role = useCoachRole();
  const invites = links.data?.asAthlete.filter((l) => l.status === 'pending') ?? [];
  const athletes = links.data?.asCoach.filter((l) => l.status === 'active').length ?? 0;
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
      {(role.data === true || athletes > 0) && (
        <Link to="/coach" className={styles.review}>
          <span className={styles.reportTitles}>
            <span className={styles.reportKicker}>Coach · {plural(athletes, 'athlète', 'athlètes')}</span>
            <span className={styles.reportName}>Espace coach</span>
          </span>
          <span className={styles.reportMeta}><Icon name="chevron" size={18} /></span>
        </Link>
      )}
    </>
  );
}
