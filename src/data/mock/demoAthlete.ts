import { todayIso } from '../../domain/dates';
import type { Id, IsoDate, IsoDateTime } from '../../domain/model';
import { addDays, mondayOf } from '../../domain/planning';
import { DEFAULT_VARIANT } from '../../domain/variants';
import { journalSchema } from '../shared/journal';
import type { MockDb } from './db';
import { withVariantIds } from './seed';

/** Athlète fictif du mode démo : tous les comptes démo partagent la même base locale, lui a la sienne. */
export const DEMO_ATHLETE = { id: 'demo-athlete', email: 'lea@mymuscle.app', name: 'Léa (démo)' };
/** Coach fictif qui invite le compte démo (côté athlète de la démo). */
export const DEMO_COACH = { id: 'demo-coach', email: 'coach@mymuscle.app', name: 'Coach démo' };

interface Lift { name: string; muscles: string[]; base: number; step: number; reps: number }

const A: Lift[] = [
  { name: 'Squat', muscles: ['Quadriceps', 'Fessiers'], base: 80, step: 2.5, reps: 6 },
  { name: 'Développé couché', muscles: ['Pectoraux', 'Triceps'], base: 52.5, step: 1.25, reps: 8 },
];
const B: Lift[] = [
  { name: 'Soulevé de terre', muscles: ['Ischio-jambiers', 'Fessiers'], base: 100, step: 2.5, reps: 5 },
  { name: 'Tractions', muscles: ['Dos', 'Biceps'], base: 0, step: 0, reps: 6 },
];

/**
 * Trois semaines d'entraînement de Léa, relatives à `now` : cycle A en cours depuis 10 jours, séances
 * lundi et jeudi, comptes rendus avec énergie et ressentis, nuits de sommeil. Rien n'est daté en dur.
 */
export function buildDemoAthleteSeed(genId: (prefix: string) => Id, createdAt: IsoDateTime): MockDb {
  const today = todayIso(new Date(createdAt));
  const exercises = [...A, ...B].map((l) => {
    const id = genId('exercise');
    return {
      id, name: l.name, description: '', muscleGroups: l.muscles,
      variants: withVariantIds([{ name: DEFAULT_VARIANT, isDefault: true }], id, genId), isCustom: true, createdAt,
    };
  });
  const idOf = (name: string): Id => exercises.find((e) => e.name === name)?.id ?? '';
  const sA = { id: genId('session'), name: 'Haut + jambes A', createdAt, cycle: 'A' as const };
  const sB = { id: genId('session'), name: 'Tirage B', createdAt, cycle: 'B' as const };

  const performances: Record<string, unknown>[] = [];
  const logs: unknown[] = [];
  const monday = mondayOf(today);
  // Séances passées : lundis et jeudis des 3 dernières semaines (jusqu'à hier).
  const days: IsoDate[] = [];
  for (let w = 2; w >= 0; w -= 1) {
    for (const d of [0, 3]) {
      const date = addDays(addDays(monday, -7 * w), d);
      if (date < today) days.push(date);
    }
  }
  const startedOn = addDays(today, -10);
  days.forEach((date, k) => {
    const inA = date >= startedOn;
    const session = inA ? sA : sB;
    const lifts = inA ? A : B;
    lifts.forEach((l) => {
      const weight = l.base + l.step * k;
      for (let n = 1; n <= 3; n += 1) {
        performances.push({
          id: genId('perf'), exercise_id: idOf(l.name), exercise_name: l.name, session_name: session.name,
          reps: l.reps - (n - 1), weight: weight - (n === 3 ? l.step : 0), rpe: 7 + n,
          variant_id: exercises.find((e) => e.name === l.name)?.variants[0]?.id ?? null,
          variant_name: DEFAULT_VARIANT, series_number: n, performance_date: date, created_at: `${date}T18:${String(10 + n)}:00.000Z`,
        });
      }
    });
    logs.push({
      id: genId('log'), date, sessionId: session.id, sessionName: session.name, cycle: inA ? 'A' : 'B',
      mood: k === days.length - 1 ? 'Grosse journée de boulot, un peu fatiguée.' : 'En forme.',
      exercises: lifts.map((l, i) => ({
        exerciseId: idOf(l.name), name: l.name,
        energy: k === days.length - 1 && i === 0 ? 4 : 7,
        note: k === days.length - 1 && i === 0 ? 'Légère gêne au genou droit en bas du mouvement.' : '',
        warmupSets: [],
      })),
      warmupDone: [],
    });
  });

  const sleep: Record<IsoDate, { bed: string; wake: string }> = {};
  for (let i = 1; i <= 14; i += 1) {
    const wake = addDays(today, -i + 1);
    sleep[wake] = { bed: i % 4 === 0 ? '00:40' : '23:10', wake: i % 3 === 0 ? '06:20' : '07:05' };
  }

  return {
    version: 2,
    createdAt,
    updatedAt: createdAt,
    exercises,
    sessions: [sA, sB],
    sessionExercises: [
      ...A.map((l) => ({ sessionId: sA.id, exerciseId: idOf(l.name), seriesCount: 3 })),
      ...B.map((l) => ({ sessionId: sB.id, exerciseId: idOf(l.name), seriesCount: 3 })),
    ],
    performances,
    coachNotesByExerciseId: {},
    generalAdvice: null,
    cycleState: { current: 'A', startedOn, lengthDays: 14, extraDays: 0 },
    weekPlan: {
      days: { A: [sA.id, null, null, sA.id, null, null, null], B: [sB.id, null, null, sB.id, null, null, null] },
      overrides: [],
    },
    journal: journalSchema.parse({
      logs, blockNotes: {}, warmups: { catalog: [], bySession: {}, routines: {} },
      setups: {}, coachNotes: {}, supersets: {}, sleep, naps: { [addDays(today, -2)]: [{ start: '13:30', end: '14:00' }] },
    }),
  };
}

/** Stockage préfixé : la base de l'athlète démo vit à côté de celle du compte démo, sans la toucher. */
export function prefixedStorage(storage: Storage, prefix: string): Storage {
  return {
    get length() { return storage.length; },
    clear: () => {
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k?.startsWith(prefix)) keys.push(k);
      }
      keys.forEach((k) => { storage.removeItem(k); });
    },
    getItem: (k) => storage.getItem(prefix + k),
    key: (i) => storage.key(i),
    removeItem: (k) => { storage.removeItem(prefix + k); },
    setItem: (k, v) => { storage.setItem(prefix + k, v); },
  };
}
