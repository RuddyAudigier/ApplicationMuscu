import type { AdviceRepo } from '../ports';
import { type Db, fail, isSchemaGap, must, NO_ROWS, run } from './client';
import { mapAdviceRow } from './mappers';


/**
 * Conseils généraux du coach : une ligne par compte (clé `user_id`, remplie par `auth.uid()`).
 * La RLS ne renvoie que la ligne du compte connecté : aucun filtre côté app.
 */
export function createAdviceRepo(db: Db): AdviceRepo {
  return {
    async get() {
      const ctx = 'Lecture des conseils';
      const { data, error, status } = await run(
        db.from('general_advice').select('training_notes, nutrition_notes, sleep_notes').single(), ctx);
      if (error) {
        if (error.code === NO_ROWS || isSchemaGap(error)) return null;
        fail(error, ctx, status);
      }
      return mapAdviceRow(data);
    },
    async save(a) {
      await must(db.from('general_advice').upsert([{
        training_notes: a.training,
        nutrition_notes: a.nutrition,
        sleep_notes: a.sleep,
        updated_at: new Date().toISOString(),
      }], { onConflict: 'user_id' }), 'Sauvegarde des conseils');
    },
  };
}
