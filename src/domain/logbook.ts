import type { Id, IsoDate, Performance, Variant } from './model';
import { isRealSession } from './sessions';
import { sameVariant } from './variants';

/** Séries d'un exercice (une variante) faites pendant une séance, dans l'ordre. */
export interface ExerciseEntry { date: IsoDate; sessionName: string; series: Performance[] }

/** Toutes les fois où cet exercice a été fait avec cette variante, de la plus récente à la plus ancienne. */
export function exerciseHistory(perfs: Performance[], exerciseId: Id, variant: Variant): ExerciseEntry[] {
  const byKey = new Map<string, ExerciseEntry>();
  for (const p of perfs) {
    if (p.exerciseId !== exerciseId || p.isBaseline || !sameVariant(p, variant)) continue;
    const key = `${p.performanceDate}|${p.sessionName}`;
    const entry = byKey.get(key) ?? { date: p.performanceDate, sessionName: p.sessionName, series: [] };
    entry.series.push(p);
    byKey.set(key, entry);
  }
  const at = (e: ExerciseEntry): string => e.series[e.series.length - 1]?.createdAt ?? '';
  for (const e of byKey.values()) {
    e.series.sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.serieNumber - b.serieNumber);
  }
  return [...byKey.values()].sort((a, b) => b.date.localeCompare(a.date) || at(b).localeCompare(at(a)));
}

/**
 * « La dernière fois » : dernière vraie séance avec cet exercice et cette variante, avant la séance en cours.
 * Les records saisis à la main ou importés n'en sont pas une.
 */
export function lastTime(
  perfs: Performance[], exerciseId: Id, variant: Variant, current: { date: IsoDate; sessionName: string },
): ExerciseEntry | null {
  const before = perfs.filter((p) => isRealSession(p) && p.performanceDate <= current.date
    && !(p.performanceDate === current.date && p.sessionName === current.sessionName));
  return exerciseHistory(before, exerciseId, variant)[0] ?? null;
}
