import { useEffect, useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  useAppPath, useAthleteFeedback, useMarkSeen, useMyFeedback, usePerformances, useSeenSessions, useSendFeedback, useViewer,
} from '@/data/queries';
import { sessionKey, sessionsToReview, type SessionFeedback } from '@/domain/coach';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { plural } from '@/domain/text';
import { Button, Field, Icon, useToast } from '@/ui';
import { markFeedbackRead } from './feedbackRead';
import styles from './ReportScreen.module.css';

const NOT_SAVED = 'Non enregistré : vérifie ta connexion.';

/**
 * Coach : un seul retour pour la séance entière, envoyé à l'athlète (compte rendu + accueil).
 * Envoyer ou « Vu, rien à dire » passe la séance en vue et ouvre la suivante à commenter.
 */
export function CoachFeedbackPanel({ date, sessionName }: { date: string; sessionName: string }) {
  const viewer = useViewer();
  const athleteId = viewer?.athleteId ?? '';
  const feedback = useAthleteFeedback(athleteId);
  if (!viewer || !feedback.isSuccess) return null;
  const key = sessionKey(date, sessionName);
  const existing = feedback.data.find((f) => f.sessionKey === key) ?? null;
  return <FeedbackEditor key={existing?.updatedAt ?? 'new'} date={date} sessionName={sessionName} existing={existing} />;
}

function FeedbackEditor({ date, sessionName, existing }: { date: string; sessionName: string; existing: SessionFeedback | null }) {
  const viewer = useViewer();
  const athleteId = viewer?.athleteId ?? '';
  const perfs = usePerformances();
  const seen = useSeenSessions(athleteId);
  const send = useSendFeedback(athleteId);
  const mark = useMarkSeen(athleteId);
  const navigate = useNavigate();
  const location = useLocation();
  const appPath = useAppPath();
  const toast = useToast();
  const titleId = useId();
  const [text, setText] = useState(existing?.text ?? '');
  if (!viewer || !perfs.data || !seen.data) return null;

  const key = sessionKey(date, sessionName);
  const queue = sessionsToReview(perfs.data, seen.data, todayIso());
  const next = queue.find((s) => s.key !== key);
  const isSeen = seen.data.has(key);
  const left = queue.filter((s) => s.key !== key).length;
  const goNext = (): void => {
    if (next) {
      void navigate(appPath(`/report?date=${next.date}&seance=${encodeURIComponent(next.sessionName)}`), { replace: true });
      return;
    }
    toast.show(`Tout est commenté pour ${viewer.athleteName}.`, 'success');
    if (location.key !== 'default') void navigate(-1);
    else void navigate(appPath('/'));
  };
  const busy = send.isPending || mark.isPending;

  return (
    <section id="retour-seance" className={styles.feedback} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.feedbackTitle}>Ton retour sur la séance</h2>
      <p className={styles.feedbackHint}>
        Un seul retour pour toute la séance « {sessionName} » du {isoToShortFr(date)}. {viewer.athleteName} le voit sur
        son compte rendu et sur son accueil.
      </p>
      {existing && existing.text && (
        <p className={styles.feedbackSent}>
          <Icon name="check" size={16} /> Envoyé le {isoToShortFr(existing.updatedAt.slice(0, 10))} · tu peux le corriger.
        </p>
      )}
      <Field
        as="textarea"
        rows={5}
        label={`Retour pour ${viewer.athleteName}`}
        placeholder="Ex. Belle séance ! Squat plus solide que la semaine dernière. Pour l’épaule : on retire les dips jeudi, on en parle en visio."
        value={text}
        onChange={(e) => { setText(e.target.value); }}
      />
      <Button
        variant="accent"
        size="lg"
        fullWidth
        icon="mail"
        loading={send.isPending}
        disabled={busy || !text.trim() || text.trim() === existing?.text}
        onClick={() => {
          send.mutate({ sessionKey: key, text }, {
            onSuccess: () => {
              toast.show('Retour envoyé.', 'success');
              goNext();
            },
            onError: () => { toast.show(NOT_SAVED, 'error'); },
          });
        }}
      >
        {next ? 'Envoyer · séance suivante' : 'Envoyer le retour'}
      </Button>
      {!isSeen ? (
        <Button
          variant="secondary"
          fullWidth
          icon="check"
          loading={mark.isPending}
          disabled={busy}
          onClick={() => {
            mark.mutate([key], { onSuccess: goNext, onError: () => { toast.show(NOT_SAVED, 'error'); } });
          }}
        >
          {next ? 'Vu, rien à dire · suivante' : 'Vu, rien à dire'}
        </Button>
      ) : next ? (
        <Button variant="ghost" fullWidth icon="arrow" onClick={goNext}>Séance suivante à commenter</Button>
      ) : null}
      {left > 0 && <p className={styles.reviewHint}>Encore {plural(left, 'séance', 'séances')} à commenter</p>}
    </section>
  );
}

/** Athlète : retour de son coach sur cette séance, marqué lu à l'affichage. */
export function AthleteFeedback({ date, sessionName }: { date: string; sessionName: string }) {
  const viewer = useViewer();
  const feedback = useMyFeedback();
  const found = viewer ? undefined : feedback.data?.find((f) => f.sessionKey === sessionKey(date, sessionName) && f.text.trim());
  useEffect(() => {
    if (found) markFeedbackRead(found);
  }, [found]);
  if (!found) return null;
  return (
    <section className={styles.coachFeedback} aria-label="Retour de ton coach">
      <span className={styles.coachFeedbackKicker}>Retour de {found.coachName || 'ton coach'} · {isoToShortFr(found.updatedAt.slice(0, 10))}</span>
      <p className={styles.coachFeedbackText}>{found.text}</p>
    </section>
  );
}
