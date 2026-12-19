import { z } from 'zod';
import type { WeeklyCheckin } from '../../domain/checkin';

const text = z.string().max(4000).catch('');

/** Réponses d'un bilan relues depuis le stockage : un champ illisible devient vide, jamais bloquant. */
const answersSchema = z.object({
  score: z.number().int().min(0).max(10).catch(0),
  why: text, obstacle: text,
  nutrition: z.boolean().nullable().catch(null),
  victory: text,
  needs: z.array(z.string()).catch([]),
  needsOther: text, goals: text, visio: text, question: text, helps: text, adjust: text, improve: text,
  share: z.enum(['yes', 'yes_name', 'no']).nullable().catch(null),
  finalWord: text,
});

/** Bilan complet : semaine (lundi), date d'envoi, réponses. `null` si la semaine ou la date manque. */
export function parseCheckin(week: unknown, submittedAt: unknown, answers: unknown): WeeklyCheckin | null {
  if (typeof week !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(week) || typeof submittedAt !== 'string') return null;
  const a = answersSchema.parse(typeof answers === 'object' && answers !== null ? answers : {});
  return { ...a, week: week.slice(0, 10), submittedAt };
}

/** Réponses seules (colonne `answers`). */
export function checkinAnswers(c: WeeklyCheckin): Omit<WeeklyCheckin, 'week' | 'submittedAt'> {
  const answers: Partial<WeeklyCheckin> = { ...c };
  delete answers.week;
  delete answers.submittedAt;
  return answers as Omit<WeeklyCheckin, 'week' | 'submittedAt'>;
}
