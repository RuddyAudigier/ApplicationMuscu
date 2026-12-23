import type { Performance, Variant } from './model';
import { sameVariant } from './variants';

/** Lignes toujours affichées ; au-delà, seulement les reps vraiment faites. */
export const TABLE_REPS = 30;
/** Au-delà : faute de frappe, ignorée. */
const MAX_REPS = 999;
const w0 = (p: Performance): number => p.weight ?? 0;

/** Appartenance d'une perf à une colonne de variante : même identité que la détection de PR. */
const inColumn = (p: Performance, v: Variant): boolean => sameVariant(p, v);

/** Meilleure perf par reps (index 0 = 1 rep), au moins 30 cases, plus si une série dépasse 30 reps ; égalité → la plus récente. */
export function bestByReps(perfs: Performance[], variant: Variant): (Performance | null)[] {
  const cells: (Performance | null)[] = Array.from({ length: TABLE_REPS }, () => null);
  for (const p of perfs) {
    if (!inColumn(p, variant)) continue;
    const reps = Math.trunc(p.reps);
    if (!Number.isFinite(reps) || reps < 1 || reps > MAX_REPS) continue;
    while (cells.length < reps) cells.push(null);
    const existing = cells[reps - 1] ?? null;
    if (existing === null || w0(p) > w0(existing) || (w0(p) === w0(existing) && p.performanceDate > existing.performanceDate)) {
      cells[reps - 1] = p;
    }
  }
  return cells;
}

/** Vide les cellules dominées (≥ reps et ≥ poids, un strict). Pas d'epsilon. */
export function paretoMask(cells: (Performance | null)[]): (Performance | null)[] {
  return cells.map((p, i) => {
    if (!p) return null;
    const dominated = cells.some((o, j) => {
      if (!o) return false;
      return j >= i && w0(o) >= w0(p) && (j > i || w0(o) > w0(p));
    });
    return dominated ? null : p;
  });
}
