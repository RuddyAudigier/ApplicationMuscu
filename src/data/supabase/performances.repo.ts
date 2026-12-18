import { todayIso } from '../../domain/dates';
import type { Performance } from '../../domain/model';
import type { PerformancesRepo } from '../ports';
import { type Db, fail, must, type PgResult, run } from './client';
import { mapPerformanceRow, parseRows, preparePerformances, type PerformanceRowWrite } from '../shared/rules';

const PAGE_SIZE = 1000;

/**
 * Retry « legacy » sans `rpe` / `variant_*` (INV §3.4) : uniquement sur colonne absente
 * (`PGRST204`, `42703`), ou erreur 400 sans code citant ces colonnes. Jamais sur 23503/23514.
 */
function isLegacySchemaError(res: PgResult): boolean {
  const { error, status } = res;
  if (!error) return false;
  if (error.code === 'PGRST204' || error.code === '42703') return true;
  const msg = error.message.toLowerCase();
  return !error.code && status === 400 && (msg.includes('rpe') || msg.includes('variant'));
}

const withoutRpeAndVariant = (r: PerformanceRowWrite) => ({
  exercise_id: r.exercise_id, exercise_name: r.exercise_name, session_name: r.session_name, reps: r.reps,
  weight: r.weight, series_number: r.series_number, performance_date: r.performance_date,
});

/** Performances (séries) dans Supabase : lecture paginée, ajout, correction et suppression. */
export function createPerformancesRepo(db: Db, now: () => Date = () => new Date()): PerformancesRepo {
  return {
    /** Lecture paginée jusqu'à épuisement (D4 : PostgREST plafonne à 1000 lignes). */
    async list() {
      const out: Performance[] = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        const page = await must(
          db.from('performances').select('*')
            .order('performance_date', { ascending: false })
            .order('created_at', { ascending: false })
            // Départage unique : les lots partagent date et `created_at` (pages stables).
            .order('id', { ascending: false })
            .range(from, from + PAGE_SIZE - 1),
          'Lecture des performances',
        );
        const rows = Array.isArray(page) ? (page as unknown[]) : [];
        out.push(...parseRows(rows, mapPerformanceRow, 'performances'));
        if (rows.length < PAGE_SIZE) return out;
      }
    },

    /**
     * Aucune suppression de performance (D1 : pas de nettoyage « obsolètes »).
     *
     * Rejeu hors-ligne (D8), compromis assumé : un échec `fetch` / status 0 (ou 503) peut survenir
     * après que l'insert a été validé côté serveur. Il lève quand même `NetworkError` et le lot est
     * mis en file : au rejeu, une ligne peut être dupliquée. Une ligne dupliquée est identique
     * (reps, poids, date) : elle ne crée jamais de faux PR, alors que l'abandonner perdrait la
     * performance. 502/504 (réponse perdue après traitement probable) ne sont PAS mis en file.
     */
    async add(inputs) {
      const ctx = 'Enregistrement des performances';
      const rows = preparePerformances(inputs, todayIso(now()));
      if (rows.length === 0) return { written: 0 };
      const insertOnce = { idempotent: false };
      const res = await run(db.from('performances').insert(rows), ctx, insertOnce);
      if (res.error) {
        if (!isLegacySchemaError(res)) fail(res.error, ctx, res.status);
        await must(db.from('performances').insert(rows.map(withoutRpeAndVariant)), ctx, insertOnce);
      }
      return { written: rows.length };
    },

    /** Correction depuis le compte rendu ; base ancienne sans `rpe` / `variant_*` : reps et charge seules. */
    async update(patches) {
      const ctx = 'Correction des séries';
      for (const { id, patch } of patches) {
        const row = {
          reps: patch.reps, weight: patch.weight, rpe: patch.rpe,
          variant_id: patch.variantId || null, variant_name: patch.variantName,
          ...(patch.performanceDate ? { performance_date: patch.performanceDate } : {}),
        };
        const res = await run(db.from('performances').update(row).eq('id', id), ctx);
        if (res.error) {
          if (!isLegacySchemaError(res)) fail(res.error, ctx, res.status);
          const legacy = { reps: row.reps, weight: row.weight, ...(patch.performanceDate ? { performance_date: patch.performanceDate } : {}) };
          await must(db.from('performances').update(legacy).eq('id', id), ctx);
        }
      }
    },

    /** Seule suppression de performance : demandée par l'utilisateur, ligne par ligne (record faux). */
    async remove(ids) {
      if (ids.length === 0) return;
      await must(db.from('performances').delete().in('id', ids), 'Suppression du record');
    },
  };
}
