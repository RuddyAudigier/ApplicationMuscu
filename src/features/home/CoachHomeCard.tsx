import { Link } from 'react-router';
import { useCheckins, useCoachLinks, useMyFeedback } from '@/data/queries';
import { dueCheckinWeek, weekLabel } from '@/domain/checkin';
import { displayName } from '@/domain/coach';
import { todayIso } from '@/domain/dates';
import { dayLabel } from '@/domain/planning';
import { isFeedbackUnread } from '@/features/report';
import { plural } from '@/domain/text';
import { buttonClasses, cx, Icon } from '@/ui';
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
        <Link to={`/report?date=${date}&seance=${encodeURIComponent(session)}`} className={styles.coachCard} data-tone="accent">
          <span className={styles.coachKicker}>
            {unread.length > 1 ? `${String(unread.length)} nouveaux retours` : 'Nouveau retour'} de {latest.coachName || 'ton coach'}
          </span>
          <span className={styles.coachTitle}>{session} · {dayLabel(date)}</span>
          <span className={styles.coachExcerpt}>« {latest.text.trim()} »</span>
          <span className={styles.coachMore}>Lire le retour <Icon name="chevron" size={18} /></span>
        </Link>
      )}
      {due && coach && (
        <Link to={`/bilan-semaine?semaine=${due}`} className={styles.coachCard}>
          <span className={styles.coachKicker}>Bilan de la semaine</span>
          <span className={styles.coachTitle}>Semaine du {weekLabel(due)}</span>
          <span className={styles.muted}>
            5 minutes pour faire le point avec {displayName(coach.coachName, coach.coachEmail)}. À envoyer d’ici mardi.
          </span>
          <span className={cx(buttonClasses('accent'), styles.coachAction)}><Icon name="book" size={18} /> Remplir mon bilan</span>
        </Link>
      )}
    </>
  );
}
