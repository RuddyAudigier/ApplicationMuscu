import type { SupabaseClient } from '@supabase/supabase-js';
import type { DataBackend } from '../ports';
import { createAdviceRepo } from './advice.repo';
import { createSupabaseAuth } from './auth.repo';
import { asDb } from './client';
import { createCoachNotesRepo } from './coachNotes.repo';
import { CORRUPT_KEY as CYCLES_CORRUPT_KEY, createCycleFallback, STORAGE_KEY as CYCLES_KEY } from './cycleFallback';
import { createCyclesRepo } from './cycles.repo';
import { createExercisesRepo } from './exercises.repo';
import { createPerformancesRepo } from './performances.repo';
import { createSessionsRepo } from './sessions.repo';
import { createWeekPlanRepo, STORAGE_KEY as WEEK_PLAN_KEY } from './weekPlan.repo';
import { createJournalRepo, STORAGE_KEY as JOURNAL_KEY } from './journal.repo';

/** Replis locaux Supabase propres au compte connecté (effacés quand le compte change). */
export const SUPABASE_LOCAL_KEYS: readonly string[] = [CYCLES_KEY, CYCLES_CORRUPT_KEY, JOURNAL_KEY, WEEK_PLAN_KEY];

/** `storage` : repli local des cycles si la migration 2026-11-23 n'est pas jouée. */
export function createSupabaseBackend(client: SupabaseClient, storage: Storage = localStorage): DataBackend {
  const db = asDb(client);
  const coachNotes = createCoachNotesRepo(db);
  const cycleFallback = createCycleFallback(storage);
  return {
    kind: 'supabase',
    auth: createSupabaseAuth(client),
    exercises: createExercisesRepo(db, coachNotes),
    sessions: createSessionsRepo(db, cycleFallback),
    performances: createPerformancesRepo(db),
    coachNotes,
    advice: createAdviceRepo(db),
    cycles: createCyclesRepo(db, cycleFallback),
    weekPlan: createWeekPlanRepo(db, storage),
    journal: createJournalRepo(db, storage),
  };
}
