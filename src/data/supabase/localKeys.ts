import { CORRUPT_KEY as CYCLES_CORRUPT_KEY, STORAGE_KEY as CYCLES_KEY } from './cycleFallback';
import { STORAGE_KEY as JOURNAL_KEY } from './journal.repo';
import { STORAGE_KEY as WEEK_PLAN_KEY } from './weekPlan.repo';

/** Replis locaux Supabase propres au compte connecté (effacés quand le compte change). */
export const SUPABASE_LOCAL_KEYS: readonly string[] = [CYCLES_KEY, CYCLES_CORRUPT_KEY, JOURNAL_KEY, WEEK_PLAN_KEY];
