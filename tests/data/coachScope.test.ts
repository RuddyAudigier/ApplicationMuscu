import { describe, expect, it } from 'vitest';
import { asDb } from '../../src/data/supabase/client';
import { scopeDb } from '../../src/data/supabase/scope';
import { fakeSupabase, ok, op, type FakeCall } from './helpers';

const setup = (owner: string | null, strict = false) => {
  const { client, calls } = fakeSupabase(() => ok([]));
  return { db: scopeDb(asDb(client), () => owner, { strict }), calls };
};
const at = (calls: FakeCall[], i: number): FakeCall => {
  const call = calls[i];
  if (!call) throw new Error(`requête ${String(i)} absente`);
  return call;
};
const eqs = (call: { ops: { m: string; args: unknown[] }[] }) => call.ops.filter((o) => o.m === 'eq').map((o) => o.args);

describe('scopeDb', () => {
  it('filtre select / update / delete sur user_id', async () => {
    const { db, calls } = setup('u1');
    await db.from('performances').select('*').eq('id', 'p1');
    await db.from('performances').update({ reps: 5 }).eq('id', 'p1');
    await db.from('performances').delete().eq('id', 'p1');
    for (const call of calls) expect(eqs(call)).toEqual([['user_id', 'u1'], ['id', 'p1']]);
  });

  it('pose user_id sur les lignes insérées', async () => {
    const { db, calls } = setup('u1');
    await db.from('sessions').insert([{ name: 'A' }]);
    expect(op(at(calls, 0), 'insert')?.[0]).toEqual([{ name: 'A', user_id: 'u1' }]);
  });

  it('sans compte connu, la requête part telle quelle', async () => {
    const { db, calls } = setup(null);
    await db.from('sessions').select('*');
    await db.from('sessions').insert([{ name: 'A' }]);
    expect(eqs(at(calls, 0))).toEqual([]);
    expect(op(at(calls, 1), 'insert')?.[0]).toEqual([{ name: 'A' }]);
  });

  it('strict sans athlète : lecture refusée', async () => {
    const { db, calls } = setup(null, true);
    await expect(db.from('sessions').select('*')).rejects.toThrow('Athlète inconnu');
    expect(calls).toHaveLength(0);
  });
});
