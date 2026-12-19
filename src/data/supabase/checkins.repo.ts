import type { CheckinsRepo } from '../ports';
import { checkinAnswers, parseCheckin } from '../shared/checkin';
import { type Db, fail, isSchemaGap, must, run } from './client';

/**
 * Bilans de la semaine (`weekly_checkins`, une ligne par semaine) : l'athlète écrit les siens,
 * son coach les lit (RLS). Table absente (base pas migrée) : aucun bilan.
 */
export function createCheckinsRepo(db: Db): CheckinsRepo {
  return {
    async list() {
      const ctx = 'Lecture des bilans de la semaine';
      const { data, error, status } = await run(
        db.from('weekly_checkins').select('week_start, submitted_at, answers').order('week_start', { ascending: false }), ctx);
      if (error) {
        if (isSchemaGap(error)) return [];
        fail(error, ctx, status);
      }
      return (Array.isArray(data) ? data : [])
        .map((r: { week_start?: unknown; submitted_at?: unknown; answers?: unknown }) => parseCheckin(r.week_start, r.submitted_at, r.answers))
        .filter((c) => c !== null);
    },
    async save(c) {
      await must(db.from('weekly_checkins').upsert([{
        week_start: c.week, submitted_at: c.submittedAt, answers: checkinAnswers(c),
      }], { onConflict: 'user_id,week_start' }), 'Envoi du bilan de la semaine');
    },
  };
}
