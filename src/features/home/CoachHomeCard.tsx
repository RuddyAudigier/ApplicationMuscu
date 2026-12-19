import { Link } from 'react-router';
import { useCheckins, useCoachLinks, useMyFeedback } from '@/data/queries';
import { dueCheckinWeek, weekLabel } from '@/domain/checkin';
import { displayName } from '@/domain/coach';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { isFeedbackUnread } from '@/features/report';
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

/**
 * Athlète suivi : bilan de la semaine à envoyer (du vendredi au mardi) et retours du coach pas
 * encore lus, chacun ouvrant directement la bonne page.
 */
export function CoachUpdatesCards() {
  const links = useCoachLinks();
  const coach = links.data?.asAthlete.find((l) => l.status === 'active');
  const checkins = useCheckins();
  const feedback = useMyFeedback();
  const due = coach && checkins.data ? dueCheckinWeek(todayIso(), checkins.data) : null;
  const unread = (feedback.data ?? []).filter(isFeedbackUnread).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const latest = unread[0];
  const [date = '', session = ''] = latest ? [latest.sessionKey.slice(0, 10), latest.sessionKey.slice(11)] : [];
  return (
    <>
      {latest && (
        <Link
          to={`/report?date=${date}&seance=${encodeURIComponent(session)}`}
          className={cx(styles.review, styles.reviewAccent)}
        >
          <span className={styles.reportTitles}>
            <span className={styles.reportKicker}>
              {unread.length > 1 ? plural(unread.length, 'nouveau retour', 'nouveaux retours') : 'Nouveau retour'} de {latest.coachName || 'ton coach'}
            </span>
            <span className={styles.reportName}>Séance {session} du {isoToShortFr(date)}</span>
          </span>
          <span className={styles.reportMeta}><Icon name="chevron" size={18} /></span>
        </Link>
      )}
      {due && coach && (
        <Link to={`/bilan-semaine?semaine=${due}`} className={styles.review}>
          <span className={styles.reportTitles}>
            <span className={styles.reportKicker}>À envoyer à {displayName(coach.coachName, coach.coachEmail)}</span>
            <span className={styles.reportName}>Bilan de la semaine · {weekLabel(due)}</span>
          </span>
          <span className={styles.reportMeta}><Icon name="chevron" size={18} /></span>
        </Link>
      )}
    </>
  );
}
