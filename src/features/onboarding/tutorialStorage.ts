/**
 * Avancement du tutoriel sur cet appareil : vu (fini ou passé) et étape en cours (reprise).
 * Clé effacée quand le compte change (`USER_KEYS`) : un autre compte vide le reverra.
 */
export const TUTORIAL_KEY = 'mymuscle_tutorial_v1';

export interface TutorialProgress {
  seen: boolean;
  step: number;
}

const EMPTY: TutorialProgress = { seen: false, step: 0 };

/** Avancement enregistré ; rien de lisible = jamais commencé. */
export function loadTutorial(): TutorialProgress {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(TUTORIAL_KEY) ?? 'null');
    if (typeof raw !== 'object' || raw === null) return EMPTY;
    const { seen, step } = raw as Record<string, unknown>;
    return { seen: seen === true, step: typeof step === 'number' && Number.isInteger(step) ? step : 0 };
  } catch {
    return EMPTY;
  }
}

function save(progress: TutorialProgress): void {
  try {
    localStorage.setItem(TUTORIAL_KEY, JSON.stringify(progress));
  } catch {
    // Stockage indisponible : le tutoriel repartira du début.
  }
}

/** Étape atteinte (reprise après fermeture de l'app). */
export function saveTutorialStep(step: number): void {
  save({ ...loadTutorial(), step });
}

/** Tutoriel fini ou passé : il ne se relance plus tout seul. */
export function markTutorialSeen(): void {
  save({ seen: true, step: 0 });
}
