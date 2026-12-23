import { z } from 'zod';
import { parseEnergy, type Journal } from '../../domain/journal';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const warmupSet = z.object({
  reps: z.number().catch(0),
  weight: z.number().nullable().catch(null),
});

const logSchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  sessionId: z.string().nullable().catch(null),
  sessionName: z.string().catch(''),
  cycle: z.enum(['A', 'B']).nullable().catch(null),
  mood: z.string().catch(''),
  exercises: z.array(z.object({
    exerciseId: z.string(),
    name: z.string().catch(''),
    energy: z.unknown().optional(),
    // Ancien état par exercice (Fatigué, Motivé…) : converti en énergie.
    feeling: z.unknown().optional(),
    note: z.string().catch(''),
    warmupSets: z.array(warmupSet).catch([]),
  }).transform(({ exerciseId, name, energy, feeling, note, warmupSets }) => ({
    exerciseId, name, energy: parseEnergy(energy, feeling), note, warmupSets,
  }))).catch([]),
  warmupDone: z.array(z.object({ name: z.string(), detail: z.string().catch('') })).catch([]),
  durationMin: z.number().positive().optional().catch(undefined),
});

const hm = z.string().regex(/^\d{1,2}:\d{2}$/);
const night = z.object({ bed: hm, wake: hm });
const nap = z.object({ start: hm, end: hm });

const emptyWarmups = () => ({ catalog: [], bySession: {}, routines: {} });

/**
 * Format stocké (Supabase `journal`, mock, repli local) ; champs invalides → défauts,
 * comptes rendus illisibles ignorés. L'ancienne « forme du jour » (`form`) est ignorée.
 */
export const journalSchema = z.object({
  logs: z.array(z.unknown()).catch([]).transform((arr) =>
    arr.flatMap((raw) => {
      const r = logSchema.safeParse(raw);
      return r.success ? [r.data] : [];
    })),
  blockNotes: z.record(isoDate, z.string()).catch({}),
  warmups: z.object({
    catalog: z.array(z.object({ id: z.string().min(1), name: z.string(), detail: z.string().catch('') })).catch([]),
    bySession: z.record(z.string(), z.array(z.string())).catch({}),
    routines: z.record(z.string(), z.array(z.object({
      id: z.string().min(1),
      name: z.string(),
      block: z.string().catch(''),
      dosage: z.string().catch(''),
      note: z.string().catch(''),
    })).catch([])).catch({}),
  }).catch(emptyWarmups),
  setups: z.record(z.string(), z.record(z.string(), z.string())).catch({}),
  coachNotes: z.record(z.string(), z.record(z.string(), z.string())).catch({}),
  supersets: z.record(z.string(), z.array(z.tuple([z.string(), z.string()])).catch([])).catch({}),
  // Absent tant que l'athlète n'a rien choisi.
  tracking: z.object({ sleep: z.boolean().catch(true), nutrition: z.boolean().catch(true) }).optional().catch(undefined),
  // Une entrée illisible est ignorée seule (jamais tout le sommeil).
  sleep: z.record(z.string(), z.unknown()).catch({}).transform((rec) =>
    Object.fromEntries(Object.entries(rec).flatMap(([d, raw]) => {
      const n = night.safeParse(raw);
      return n.success && isoDate.safeParse(d).success ? [[d, n.data]] : [];
    }))),
  naps: z.record(z.string(), z.unknown()).catch({}).transform((rec) =>
    Object.fromEntries(Object.entries(rec).flatMap(([d, raw]) => {
      if (!isoDate.safeParse(d).success) return [];
      const list = z.array(z.unknown()).catch([]).parse(raw).flatMap((x) => {
        const n = nap.safeParse(x);
        return n.success ? [n.data] : [];
      });
      return list.length > 0 ? [[d, list]] : [];
    }))),
});

/** Journal validé et migré depuis le JSON stocké ; `null` si illisible. */
export function parseJournal(raw: unknown): Journal | null {
  const parsed = journalSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
