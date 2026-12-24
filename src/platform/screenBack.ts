import { useEffect } from 'react';

/** Gestionnaires de retour des écrans (ex. étape précédente du tutoriel), le plus récent d'abord. */
const screenHandlers: (() => boolean)[] = [];

/** Donne le retour Android au gestionnaire d'écran le plus récent ; `false` s'il n'en veut pas. */
export function handleScreenBack(): boolean {
  const top = screenHandlers[screenHandlers.length - 1];
  return top ? top() : false;
}

/**
 * Retour Android propre à un écran : `handler` renvoie `true` s'il a traité le retour
 * (ex. étape précédente), sinon la navigation habituelle a lieu.
 */
export function useScreenBack(handler: () => boolean): void {
  useEffect(() => {
    screenHandlers.push(handler);
    return () => {
      const i = screenHandlers.lastIndexOf(handler);
      if (i >= 0) screenHandlers.splice(i, 1);
    };
  }, [handler]);
}
