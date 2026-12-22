import type { NutritionRepo } from '../ports';
import { task, type MockContext } from './db';
import { captureUrl } from './demoCaptures';

const toDataUrl = (image: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => { resolve(reader.result as string); };
  reader.onerror = () => { reject(new Error('Image illisible.')); };
  reader.readAsDataURL(image);
});

/** Captures nutrition dans la base mock (champ `captures`, absent des anciennes bases). */
export function createMockNutritionRepo(ctx: MockContext): NutritionRepo {
  return {
    list: (from, to) => task(() => (ctx.read().captures ?? [])
      .filter((c) => c.day >= from && c.day <= to)
      .map((c) => ({ id: c.id, day: c.day, createdAt: c.createdAt, url: captureUrl(c.image) }))),
    async add(day, blob) {
      const image = await toDataUrl(blob);
      try {
        ctx.write((db) => {
          db.captures = [...(db.captures ?? []), { id: ctx.genId('capture'), day, createdAt: ctx.now().toISOString(), image }];
        });
      } catch {
        throw new Error('Stockage de la démo plein : supprime des captures puis réessaie.');
      }
    },
    remove: (id) => task(() => {
      ctx.write((db) => { db.captures = (db.captures ?? []).filter((c) => c.id !== id); });
    }),
  };
}
