import { useState } from 'react';
import { useExercises, useSessions } from '@/data/queries';
import { loadTutorial } from './tutorialStorage';

/**
 * Le tutoriel doit s'ouvrir depuis l'accueil : jamais vu sur cet appareil, et compte vide
 * (aucun exercice, aucune séance) ou tutoriel commencé puis interrompu (reprise).
 */
export function useTutorialRedirect(): boolean {
  const [progress] = useState(loadTutorial);
  const exercises = useExercises();
  const sessions = useSessions();
  if (progress.seen || !exercises.isSuccess || !sessions.isSuccess) return false;
  return progress.step > 0 || (exercises.data.length === 0 && sessions.data.length === 0);
}
