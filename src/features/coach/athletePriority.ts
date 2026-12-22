import type { AthleteSummary } from '@/domain/coach';

/** Résumé d'un athlète remonté à la vue d'ensemble. */
export interface AthleteEntry { summary: AthleteSummary; newCheckins: number }

/**
 * Rang d'un athlète : d'abord celui qui attend un retour depuis le plus longtemps, puis un bilan
 * de la semaine à lire, puis les séances manquées.
 */
function priority(entry: AthleteEntry | undefined): [number, string, number] {
  if (!entry) return [3, '', 0];
  const oldest = entry.summary.toReview[0]?.date;
  if (oldest) return [0, oldest, 0];
  if (entry.newCheckins > 0) return [1, '', 0];
  return [2, '', -entry.summary.missed.length];
}

/** Ordre de la liste : le plus en attente d'abord. */
export function compareAthletes(a: AthleteEntry | undefined, b: AthleteEntry | undefined): number {
  const [ra, da, ma] = priority(a);
  const [rb, db, mb] = priority(b);
  if (ra !== rb) return ra - rb;
  if (da !== db) return da < db ? -1 : 1;
  return ma - mb;
}
