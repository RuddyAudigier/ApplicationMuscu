import { todayIso } from '../../domain/dates';
import type { Performance } from '../../domain/model';
import { NetworkError, type PerformancesRepo } from '../ports';
import { mapPerformanceRow, parseRows, preparePerformances } from '../shared/rules';
import { task, type MockContext } from './db';

/** Même tri que Supabase : `performance_date desc`, puis `created_at desc`. */
const byDateDesc = (a: Performance, b: Performance): number =>
  b.performanceDate.localeCompare(a.performanceDate) || (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

/** Performances (séries) de la base mock, mêmes validations et tri que Supabase. */
export function createMockPerformancesRepo(ctx: MockContext): PerformancesRepo {
  return {
    list: () => task(() => parseRows(ctx.read().performances, mapPerformanceRow, 'performances').sort(byDateDesc)),

    /** Mêmes validations que Supabase ; aucune suppression (D1). Hors ligne : `NetworkError`, rien d'écrit. */
    add: (inputs) => task(() => {
      if (!ctx.isOnline()) throw new NetworkError('Hors ligne (mock) : performances non envoyées.');
      const rows = preparePerformances(inputs, todayIso(ctx.now()));
      if (rows.length === 0) return { written: 0 };
      ctx.write((db) => {
        const createdAt = ctx.now().toISOString();
        db.performances.unshift(...rows.map((r) => ({ ...r, id: ctx.genId('perf'), created_at: createdAt })));
      });
      return { written: rows.length };
    }),

    update: (patches) => task(() => {
      if (!ctx.isOnline()) throw new NetworkError('Hors ligne (mock) : séries non corrigées.');
      ctx.write((db) => {
        for (const { id, patch } of patches) {
          const row = db.performances.find((r) => r['id'] === id);
          if (!row) continue;
          Object.assign(row, {
            reps: patch.reps, weight: patch.weight, rpe: patch.rpe,
            variant_id: patch.variantId || null, variant_name: patch.variantName,
            ...(patch.performanceDate ? { performance_date: patch.performanceDate } : {}),
          });
        }
      });
    }),

    remove: (ids) => task(() => {
      if (!ctx.isOnline()) throw new NetworkError('Hors ligne (mock) : record non supprimé.');
      ctx.write((db) => {
        db.performances = db.performances.filter((r) => !ids.includes(String(r['id'])));
      });
    }),
  };
}
