import type { SupabaseClient } from '@supabase/supabase-js';
import type { Id } from '../../domain/model';
import type { DataBackend, TrainingData } from '../ports';
import { createAdviceRepo } from './advice.repo';
import { createSupabaseAuth } from './auth.repo';
import { asDb, type Db } from './client';
import { createCoachRepo } from './coach.repo';
import { createCoachNotesRepo } from './coachNotes.repo';
import { CORRUPT_KEY as CYCLES_CORRUPT_KEY, createCycleFallback, STORAGE_KEY as CYCLES_KEY } from './cycleFallback';
import { createCyclesRepo } from './cycles.repo';
import { createExercisesRepo } from './exercises.repo';
import { createPerformancesRepo } from './performances.repo';
import { createSessionsRepo } from './sessions.repo';
import { createWeekPlanRepo, STORAGE_KEY as WEEK_PLAN_KEY } from './weekPlan.repo';
import { createJournalRepo, STORAGE_KEY as JOURNAL_KEY } from './journal.repo';
import { scopeDb } from './scope';
import { createCheckinsRepo } from './checkins.repo';
import { createNutritionFiles, createNutritionRepo, type NutritionFiles } from './nutrition.repo';

/** Replis locaux Supabase propres au compte connecté (effacés quand le compte change). */
export const SUPABASE_LOCAL_KEYS: readonly string[] = [CYCLES_KEY, CYCLES_CORRUPT_KEY, JOURNAL_KEY, WEEK_PLAN_KEY];

/** Stockage en mémoire : les replis locaux d'un athlète ne touchent jamais ceux du coach. */
function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => { map.clear(); },
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => { map.delete(k); },
    setItem: (k, v) => { map.set(k, v); },
  };
}

/** Dépôts d'entraînement sur une base (déjà filtrée sur son propriétaire). */
function trainingData(db: Db, storage: Storage, files: NutritionFiles, owner: () => Id | null): TrainingData {
  const coachNotes = createCoachNotesRepo(db);
  const cycleFallback = createCycleFallback(storage);
  return {
    exercises: createExercisesRepo(db, coachNotes),
    sessions: createSessionsRepo(db, cycleFallback),
    performances: createPerformancesRepo(db),
    coachNotes,
    advice: createAdviceRepo(db),
    cycles: createCyclesRepo(db, cycleFallback),
    weekPlan: createWeekPlanRepo(db, storage),
    journal: createJournalRepo(db, storage),
    checkins: createCheckinsRepo(db),
    nutrition: createNutritionRepo(db, files, owner),
  };
}

interface AuthEvents {
  auth?: { onAuthStateChange?: (cb: (event: string, session: { user: { id: string } } | null) => void) => unknown };
}

/**
 * `storage` : repli local des cycles si la migration 2026-11-23 n'est pas jouée.
 *
 * Chaque requête est filtrée sur le compte connecté (`scopeDb`) : un coach peut lire les lignes de
 * ses athlètes (RLS), ses propres écrans ne doivent jamais les voir. Les données d'un athlète passent
 * par `coach.athlete(id)`, filtrées sur l'athlète, en lecture seule hors programme.
 */
export function createSupabaseBackend(client: SupabaseClient, storage: Storage = localStorage): DataBackend {
  const raw = asDb(client);
  const files = createNutritionFiles(client);
  let owner: string | null = null;
  // Rappel synchrone (INITIAL_SESSION puis chaque changement) : le filtre suit le compte connecté.
  (client as unknown as AuthEvents).auth?.onAuthStateChange?.((_event, session) => {
    owner = session?.user.id ?? null;
  });
  const own = trainingData(scopeDb(raw, () => owner), storage, files, () => owner);
  const athlete = (athleteId: Id): TrainingData =>
    trainingData(scopeDb(raw, () => athleteId, { strict: true }), memoryStorage(), files, () => athleteId);
  return {
    kind: 'supabase',
    auth: createSupabaseAuth(client),
    coach: createCoachRepo(client, raw, athlete),
    ...own,
  };
}
