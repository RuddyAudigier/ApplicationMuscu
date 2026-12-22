import { asDb, createSupabaseClient } from '@/data/supabase/client';

afterEach(() => { vi.unstubAllGlobals(); });

it('reads never come from the HTTP cache (Chrome keeps a 300 error forever)', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response('[]', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  await asDb(createSupabaseClient('https://x.supabase.co', 'key')).from('sessions').select('id');
  expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ cache: 'no-store' });
});
