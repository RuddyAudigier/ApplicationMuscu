import { useCallback, useEffect, useRef } from 'react';
import type { WorkoutAction } from '@/domain/workout';
import { useWorkout } from './WorkoutContext';

/** Délai de calme après la saisie des reps avant de remplir cible et charge depuis les records. */
const REPS_FILL_DELAY_MS = 300;

type Fill = Omit<Extract<WorkoutAction, { type: 'fillFromRecord' }>, 'type'>;

/** Remplissage depuis le tableau des records, différé tant que les reps bougent (anti-rafale). */
export function useRepsFill(): { scheduleFill: (fill: Fill) => void; cancelFill: () => void } {
  const { dispatch } = useWorkout();
  const timer = useRef<number | null>(null);
  const cancelFill = useCallback((): void => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => cancelFill, [cancelFill]);
  const scheduleFill = (fill: Fill): void => {
    cancelFill();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      dispatch({ type: 'fillFromRecord', ...fill });
    }, REPS_FILL_DELAY_MS);
  };
  return { scheduleFill, cancelFill };
}
