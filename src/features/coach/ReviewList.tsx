import { useState } from 'react';
import { Link } from 'react-router';
import { useMarkSeen } from '@/data/queries';
import { agoLabel, type DoneSession } from '@/domain/coach';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { plural } from '@/domain/text';
import { Button, Icon, IconButton, useToast } from '@/ui';
import { reportPath } from './AthleteScope';
import styles from './Coach.module.css';

const NOT_SAVED = 'Non enregistré : vérifie ta connexion.';

/** Une séance à commenter : ouvrir son compte rendu, ou la marquer vue d'un tap. */
function ReviewRow({ athleteId, session }: { athleteId: string; session: DoneSession }) {
  const toast = useToast();
  const mark = useMarkSeen(athleteId);
  return (
    <li className={styles.review}>
      <Link to={reportPath(athleteId, session)} className={styles.rowLink}>
        <span className={styles.rowTitle}>{session.sessionName}</span>
        <span className={styles.muted}>
          {isoToShortFr(session.date)} · {agoLabel(session.date, todayIso())} · {plural(session.series, 'série', 'séries')}
        </span>
      </Link>
      <IconButton
        icon="check"
        variant="surface"
        label={`Marquer ${session.sessionName} du ${isoToShortFr(session.date)} comme vue`}
        disabled={mark.isPending}
        onClick={() => { mark.mutate([session.key], { onError: () => { toast.show(NOT_SAVED, 'error'); } }); }}
      />
    </li>
  );
}

/**
 * Séances d'un athlète à commenter, de la plus ancienne à la plus récente : chacune s'ouvre ou se
 * marque vue d'un tap, « Tout vu » les solde d'un coup. Au-delà de `limit`, le reste se replie.
 */
export function ReviewList({ athleteId, name, reviews, limit }: {
  athleteId: string;
  name: string;
  reviews: DoneSession[];
  limit?: number;
}) {
  const toast = useToast();
  const markAll = useMarkSeen(athleteId);
  const [expanded, setExpanded] = useState(false);
  if (reviews.length === 0) {
    return <p className={styles.allSeen}><Icon name="check" size={16} /> Tout est vu</p>;
  }
  const shown = expanded || limit === undefined ? reviews : reviews.slice(0, limit);
  const hidden = reviews.length - shown.length;
  return (
    <div className={styles.reviews}>
      <div className={styles.reviewsHead}>
        <span className={styles.reviewsCount}>{plural(reviews.length, 'séance à commenter', 'séances à commenter')}</span>
        {reviews.length > 1 && (
          <Button
            variant="ghost"
            icon="check"
            loading={markAll.isPending}
            onClick={() => {
              markAll.mutate(reviews.map((r) => r.key), {
                onSuccess: () => { toast.show(`Tout est vu pour ${name}.`, 'success'); },
                onError: () => { toast.show(NOT_SAVED, 'error'); },
              });
            }}
          >
            Tout vu
          </Button>
        )}
      </div>
      <ul className={styles.list}>
        {shown.map((s) => <ReviewRow key={s.key} athleteId={athleteId} session={s} />)}
      </ul>
      {hidden > 0 && (
        <Button variant="ghost" onClick={() => { setExpanded(true); }}>
          {plural(hidden, 'autre séance', 'autres séances')}
        </Button>
      )}
    </div>
  );
}
