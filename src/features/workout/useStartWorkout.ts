import { useNavigate } from 'react-router';
import { useJournal } from '@/data/queries';
import { supersetsForSession, warmupsForSession } from '@/domain/journal';
import type { Exercise, Session } from '@/domain/model';
import { startWorkout } from '@/domain/workout';
import { isJournalSettled, usePendingReportSync } from './pendingReport';
import { saveActiveWorkout, saveLastReport } from './storage';

/**
 * Démarrage d'une séance du programme (accueil, programme), avec ses échauffements et supersets.
 * `ready` : journal fixé (sinon ils seraient perdus en silence). `auto` : rattrape aussi, à
 * l'affichage, un compte rendu resté hors du journal.
 */
export function useStartWorkout(auto = false): { ready: boolean; start: (session: Session, exercises: Exercise[]) => void } {
  const navigate = useNavigate();
  const journal = useJournal();
  const pushPendingReport = usePendingReportSync(auto);
  return {
    ready: isJournalSettled(journal),
    start: (session, exercises) => {
      saveActiveWorkout(startWorkout(
        session, exercises, new Date(), warmupsForSession(journal.data, session.id), supersetsForSession(journal.data, session.id),
      ));
      // Le dernier compte rendu reste visible jusqu'à la séance suivante : on le rattrape avant de l'effacer.
      pushPendingReport();
      saveLastReport(null);
      void navigate('/workout');
    },
  };
}
