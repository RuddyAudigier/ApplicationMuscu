import { cycleStatus, nextBlockStart, setCycleLength } from '@/domain/cycles';
import type { CycleId, CycleState, IsoDate } from '@/domain/model';

/** Étapes : 0 accueil, 1–3 méthode, 4 cycle, 5 exercices, 6 séances, 7 fin. */
export const LAST_STEP = 7;
/** Étapes comptées par la barre de progression (1 à 6). */
export const PROGRESS_STEPS = 6;

/** Durées proposées (jours) : 1 à 4 semaines, plus la durée actuelle si elle n'en fait pas partie. */
export function lengthChoices(current: number | null): number[] {
  const base = [7, 14, 21, 28];
  return current !== null && !base.includes(current) ? [...base, current].sort((a, b) => a - b) : base;
}

/** « 2 sem. », « 2,5 sem. » */
export const shortWeeks = (days: number): string => `${String(Math.round(days / 3.5) / 2).replace('.', ',')} sem.`;

/**
 * Cycle à enregistrer d'après les choix, ou `null` s'il n'y a rien à changer.
 * Compte neuf : démarre aujourd'hui. Cycle existant : changer de cycle repart d'aujourd'hui,
 * changer seulement la durée garde la date de début (comme dans Réglages).
 */
export function plannedCycle(stored: CycleState | null, today: IsoDate, days: number, start: CycleId): CycleState | null {
  if (!stored || cycleStatus(stored, today).current !== start) {
    return { current: start, startedOn: today, lengthDays: days, extraDays: 0 };
  }
  return days === stored.lengthDays ? null : setCycleLength(stored, today, days);
}

const fmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

/** « jeu. 7 janv. » */
function shortDate(iso: IsoDate, shiftDays = 0): string {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return fmt.format(new Date(y, m - 1, d + shiftDays));
}

/** Aperçu d'un cycle : cycle en cours, son dernier jour, l'autre cycle et son premier jour. */
export function cyclePreview(state: CycleState, today: IsoDate): { current: CycleId; until: string; next: CycleId; from: string } {
  const status = cycleStatus(state, today);
  const switchOn = nextBlockStart(state, today);
  return { current: status.current, until: shortDate(switchOn, -1), next: status.next, from: shortDate(switchOn) };
}
