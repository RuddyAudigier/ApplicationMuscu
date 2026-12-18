import { MOCK_QUEUE_KEYS } from '../offlineQueue';
import type { DataBackend } from '../ports';
import { createMockCoachRepo } from './coach.repo';
import { createMockAuth, DEMO_ACCOUNT, DEMO_CODE } from './auth.repo';
import { createMockContext, task, type MockOptions } from './db';
import { createMockTraining } from './training';

/**
 * Backend local (localStorage), même contrat et mêmes validations que Supabase.
 * Seul `performances.add` lève `NetworkError`, quand le navigateur est hors ligne (démo de la file D8).
 */
export function createMockBackend(storage: Storage = localStorage, opts: MockOptions = {}): DataBackend {
  const ctx = createMockContext(storage, opts);
  const auth = createMockAuth(storage);
  return {
    kind: 'mock',
    auth,
    coach: createMockCoachRepo(storage, auth, opts),
    demo: { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password, code: DEMO_CODE },
    ...createMockTraining(ctx),
    /** Remet le seed ET vide la file hors-ligne de démo (clés `mock:`) ; la vraie file n'est jamais touchée. */
    reset: () => task(() => {
      ctx.reset();
      for (const key of [MOCK_QUEUE_KEYS.queue, MOCK_QUEUE_KEYS.failed, MOCK_QUEUE_KEYS.corrupt]) storage.removeItem(key);
    }),
  };
}
