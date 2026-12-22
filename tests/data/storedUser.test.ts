import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAuth } from '../../src/data/supabase/auth.repo';

const user = { id: 'u1', email: 'a@b.c', user_metadata: { name: 'Léa' } };
/** Jeton expiré et serveur injoignable : supabase-js répond « pas de session ». */
const client = (): SupabaseClient => ({
  auth: { storageKey: 'sb-auth', getSession: () => Promise.resolve({ data: { session: null }, error: { status: 0 } }) },
}) as unknown as SupabaseClient;

afterEach(() => { localStorage.clear(); });

describe('starting the app without network', () => {
  it('stays signed in while the session is still stored on the device', async () => {
    localStorage.setItem('sb-auth', JSON.stringify({ access_token: 'x', user }));
    expect(await createSupabaseAuth(client()).current()).toEqual({ id: 'u1', email: 'a@b.c', name: 'Léa' });
  });

  it('is signed out once the stored session is gone', async () => {
    expect(await createSupabaseAuth(client()).current()).toBeNull();
  });
});
