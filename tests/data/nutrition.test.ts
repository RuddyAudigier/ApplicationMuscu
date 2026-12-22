import { describe, expect, it, vi } from 'vitest';
import { createMockBackend } from '../../src/data/mock';
import { coachView } from '../../src/data/shared/coachView';
import { asDb } from '../../src/data/supabase/client';
import { createNutritionRepo, type NutritionFiles } from '../../src/data/supabase/nutrition.repo';
import { fakeSupabase, has, MemoryStorage, ok, op } from './helpers';

const image = new Blob(['x'], { type: 'image/jpeg' });
const DAY = '2026-12-21';

describe('captures nutrition', () => {
  it('démo : plusieurs captures un même jour, suppression, lecture seule pour le coach', async () => {
    const b = createMockBackend(new MemoryStorage());
    await b.nutrition.add(DAY, image);
    await b.nutrition.add(DAY, image);
    const list = await b.nutrition.list(DAY, DAY);
    expect(list).toHaveLength(2);
    expect(list[0]?.url).toMatch(/^data:/);
    await b.nutrition.remove(list[0]?.id ?? '');
    expect(await b.nutrition.list(DAY, DAY)).toHaveLength(1);
    await expect(coachView(b).nutrition.add(DAY, image)).rejects.toThrow('Lecture seule');
  });

  it('serveur : image rangée dans le dossier du compte ; retirée si la ligne est refusée', async () => {
    const files = { upload: vi.fn(() => Promise.resolve()), links: vi.fn(), remove: vi.fn(() => Promise.resolve()) } satisfies NutritionFiles;
    const { client, calls } = fakeSupabase((c) => (has(c, 'insert') && calls.length > 1 ? { data: null, error: { code: '42501', message: 'refus' } } : ok(null)));
    const repo = createNutritionRepo(asDb(client), files, () => 'u1');
    await repo.add(DAY, image);
    const row = (op(calls[0] ?? { table: '', ops: [] }, 'insert')?.[0] as { path: string }[])[0];
    expect(row?.path).toMatch(/^u1\/.+\.jpg$/);
    expect(files.remove).not.toHaveBeenCalled();
    await expect(repo.add(DAY, image)).rejects.toThrow('refus');
    expect(files.remove).toHaveBeenCalledTimes(1);
  });
});
