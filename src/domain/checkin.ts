import { doneSessions } from './coach';
import { isoToShortFr, parseDateToIso } from './dates';
import type { Journal } from './journal';
import type { IsoDate, IsoDateTime, Performance } from './model';
import { addDays, mondayOf } from './planning';
import { latestPrs } from './records';
import { nightMinutes } from './sleep';

/*
 * Bilan de la semaine : questionnaire envoyé par l'athlète à son coach (repris de sa fiche Google
 * Forms « Retour hebdomadaire »), avec un résumé de la semaine calculé par l'app.
 */

export const CHECKIN_NEEDS = [
  'Plus de clarté', 'Plus de structure', 'Plus de motivation', 'Plus de soutien', 'Plus de confiance',
  'Plus de repos', 'Plus de flexibilité', 'Plus de rigidité',
] as const;

export type CheckinShare = 'yes' | 'yes_name' | 'no';

export const SHARE_LABELS: Record<CheckinShare, string> = {
  yes: 'Oui, anonymement',
  yes_name: 'Oui, avec mon prénom',
  no: 'Non',
};

export interface CheckinAnswers {
  /** Note de la semaine, 1 (très difficile) à 10 (excellente). */
  score: number;
  why: string;
  obstacle: string;
  /** Carnet de nutrition rempli. */
  nutrition: boolean | null;
  victory: string;
  needs: string[];
  /** Besoin libre (« Autre »). */
  needsOther: string;
  goals: string;
  visio: string;
  question: string;
  helps: string;
  adjust: string;
  improve: string;
  share: CheckinShare | null;
  finalWord: string;
}

export interface WeeklyCheckin extends CheckinAnswers {
  /** Lundi de la semaine dont on fait le bilan. */
  week: IsoDate;
  submittedAt: IsoDateTime;
}

/** Libellés des questions, dans l'ordre du questionnaire (lecture du coach). */
export const CHECKIN_TEXT: Record<Exclude<keyof CheckinAnswers, 'score' | 'needs' | 'needsOther' | 'nutrition' | 'share'>, string> = {
  why: 'Pourquoi cette note ?',
  obstacle: 'Quel obstacle as-tu dépassé cette semaine ?',
  victory: 'Ta plus grande victoire de la semaine ?',
  goals: 'Tes 3 objectifs pour la semaine prochaine',
  visio: 'Un sujet à aborder à la prochaine visio ?',
  question: 'Une question pour une vidéo ou un TikTok ?',
  helps: 'Qu’est-ce qui t’aide le plus dans le coaching en ce moment ?',
  adjust: 'Qu’aimerais-tu qu’on ajuste ou approfondisse ?',
  improve: 'Comment ton coach peut-il s’améliorer pour la semaine qui arrive ?',
  finalWord: 'Un petit mot de la fin',
};

export const emptyAnswers = (): CheckinAnswers => ({
  score: 0, why: '', obstacle: '', nutrition: null, victory: '', needs: [], needsOther: '', goals: '', visio: '',
  question: '', helps: '', adjust: '', improve: '', share: null, finalWord: '',
});

/** Champs obligatoires manquants (mêmes que la fiche d'origine), dans l'ordre du questionnaire. */
export function missingAnswers(a: CheckinAnswers): string[] {
  const missing: string[] = [];
  if (a.score < 1 || a.score > 10) missing.push('la note de la semaine');
  if (a.nutrition === null) missing.push('le carnet de nutrition');
  if (a.needs.length === 0 && !a.needsOther.trim()) missing.push('tes besoins');
  if (!a.goals.trim()) missing.push('tes objectifs');
  if (!a.helps.trim()) missing.push('ce qui t’aide');
  if (!a.adjust.trim()) missing.push('ce qu’on ajuste');
  if (!a.improve.trim()) missing.push('comment ton coach peut s’améliorer');
  return missing;
}

/**
 * Semaine à faire : la semaine en cours à partir du vendredi, sinon la semaine passée
 * (bilan rempli le lundi ou le mardi en retard).
 */
export function checkinWeek(today: IsoDate): IsoDate {
  const monday = mondayOf(today);
  const day = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${monday}T00:00:00Z`)) / 86_400_000);
  return day >= 4 ? monday : addDays(monday, -7);
}

/** Bilan attendu et pas encore envoyé (`null` si fait). Du mercredi au jeudi : rien à faire. */
export function dueCheckinWeek(today: IsoDate, sent: readonly WeeklyCheckin[]): IsoDate | null {
  const monday = mondayOf(today);
  const day = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${monday}T00:00:00Z`)) / 86_400_000);
  if (day === 2 || day === 3) return null;
  const week = checkinWeek(today);
  return sent.some((c) => c.week === week) ? null : week;
}

/** « 14 – 20 déc. » */
export function weekLabel(week: IsoDate): string {
  return `${isoToShortFr(week)} → ${isoToShortFr(addDays(week, 6))}`;
}

/** Clé « vu » d'un bilan chez le coach (à côté des clés de séances `date|séance`). */
export const checkinKey = (week: IsoDate): string => `bilan|${week}`;

export interface WeekStats {
  sessions: { date: IsoDate; name: string }[];
  series: number;
  prs: number;
  /** Énergie moyenne des comptes rendus (/10), `null` sans compte rendu. */
  energy: number | null;
  /** Sommeil moyen par nuit (minutes), `null` sans nuit saisie. */
  sleep: number | null;
}

/** Résumé d'une semaine calculé par l'app (séances, séries, PR, énergie, sommeil). */
export function weekStats(week: IsoDate, perfs: Performance[], journal: Journal | null): WeekStats {
  const end = addDays(week, 6);
  const inWeek = (d: IsoDate | null): d is IsoDate => d !== null && d >= week && d <= end;
  const done = doneSessions(perfs).filter((s) => inWeek(s.date)).reverse();
  const series = perfs.filter((p) => !p.isBaseline && inWeek(parseDateToIso(p.performanceDate))).length;
  const prs = latestPrs(perfs, Number.MAX_SAFE_INTEGER).filter((pr) => inWeek(pr.date)).length;
  const energies = (journal?.logs ?? [])
    .filter((l) => inWeek(l.date))
    .flatMap((l) => l.exercises.map((e) => e.energy))
    .filter((e): e is number => typeof e === 'number');
  const nights = Object.entries(journal?.sleep ?? {})
    .filter(([d]) => inWeek(d))
    .map(([, n]) => nightMinutes(n))
    .filter((m): m is number => m !== null);
  const avg = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    sessions: done.map((s) => ({ date: s.date, name: s.sessionName })),
    series,
    prs,
    energy: avg(energies),
    sleep: avg(nights),
  };
}
