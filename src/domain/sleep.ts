import { cycleOn } from './cycles';
import { isoToShortFr } from './dates';
import type { Journal } from './journal';
import type { CycleId, CycleState, IsoDate } from './model';
import { addDays, mondayOf, weekdayOf } from './planning';

/** Nuit : heures « HH:MM » ; la clé dans le journal est la date du réveil. */
export interface Night { bed: string; wake: string }
/** Sieste : heures « HH:MM » le même jour ; la clé dans le journal est le jour de la sieste. */
export interface Nap { start: string; end: string }

const DAY = 1440;
/** Durées acceptées, en minutes. */
const NIGHT_MIN = 60;
const NIGHT_MAX = 16 * 60;
const NAP_MIN = 5;
const NAP_MAX = 4 * 60;
/** Nuit courte : moins de 7 h. */
export const SHORT_NIGHT = 7 * 60;
/** Nuits et siestes gardées 2 ans (nettoyage automatique à l'enregistrement). */
const KEEP_DAYS = 730;
/** Fenêtre de recherche des nuits oubliées (hors aujourd'hui). */
const MISSING_WINDOW = 7;

/** « 23:30 » → minutes depuis minuit, sinon `null`. */
export function parseHm(hm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** Minutes → « 23:30 » (modulo 24 h). */
export function formatHm(minutes: number): string {
  const m = ((Math.round(minutes) % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Minutes → « 23 h 30 » (heure de la journée). */
export function formatClock(minutes: number): string {
  const [h, m] = formatHm(minutes).split(':');
  return `${String(Number(h))} h ${m ?? '00'}`;
}

/** Durée → « 7 h 25 », « 7 h », « 45 min ». */
export function formatSleepDuration(minutes: number): string {
  const m = Math.round(Math.abs(minutes));
  if (m < 60) return `${String(m)} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${String(h)} h` : `${String(h)} h ${String(rest).padStart(2, '0')}`;
}

/**
 * Durée d'une nuit en minutes : coucher après le lever en heure (23:30 → 07:00) = coucher la veille ;
 * sinon (00:40 → 07:30) même jour. `null` si une heure est invalide.
 */
export function nightMinutes(n: Night): number | null {
  const bed = parseHm(n.bed);
  const wake = parseHm(n.wake);
  if (bed === null || wake === null) return null;
  return bed > wake ? wake + DAY - bed : wake - bed;
}

/** Durée d'une sieste en minutes (`null` si heures invalides ou fin avant début). */
export function napMinutes(n: Nap): number | null {
  const start = parseHm(n.start);
  const end = parseHm(n.end);
  if (start === null || end === null || end <= start) return null;
  return end - start;
}

/** Message d'erreur exact si la nuit est invalide, sinon `null`. */
export function nightError(n: Night): string | null {
  const d = nightMinutes(n);
  if (d === null) return 'Saisis l’heure de coucher et l’heure de lever.';
  if (d < NIGHT_MIN || d > NIGHT_MAX) return `Vérifie les heures : nuit de ${formatSleepDuration(d)}.`;
  return null;
}

/** Message d'erreur exact si la sieste est invalide, sinon `null`. */
export function napError(n: Nap): string | null {
  const start = parseHm(n.start);
  const end = parseHm(n.end);
  if (start === null || end === null) return 'Saisis le début et la fin de la sieste.';
  if (end <= start) return 'La fin de la sieste doit être après le début.';
  const d = end - start;
  if (d < NAP_MIN || d > NAP_MAX) return `Vérifie les heures : sieste de ${formatSleepDuration(d)}.`;
  return null;
}

/** Supprime nuits et siestes de plus de 2 ans. */
function purge(j: Journal, today: IsoDate): Journal {
  const limit = addDays(today, -KEEP_DAYS);
  const keep = <T>(rec: Record<IsoDate, T>): Record<IsoDate, T> =>
    Object.fromEntries(Object.entries(rec).filter(([d]) => d >= limit));
  return { ...j, sleep: keep(j.sleep), naps: keep(j.naps) };
}

const without = <T>(rec: Record<IsoDate, T>, key: IsoDate | null): Record<IsoDate, T> =>
  key === null ? rec : Object.fromEntries(Object.entries(rec).filter(([d]) => d !== key));

/** Enregistre la nuit au réveil `date` (remplace) ; `previous` = ancienne date si la nuit a été déplacée. */
export function setNight(j: Journal, date: IsoDate, night: Night, today: IsoDate, previous: IsoDate | null = null): Journal {
  const sleep = without(j.sleep, previous);
  sleep[date] = { bed: night.bed, wake: night.wake };
  return purge({ ...j, sleep }, today);
}

/** Journal sans la nuit du `date`. */
export function deleteNight(j: Journal, date: IsoDate): Journal {
  return { ...j, sleep: without(j.sleep, date) };
}

const byStart = (a: Nap, b: Nap): number => (parseHm(a.start) ?? 0) - (parseHm(b.start) ?? 0);

/** Siestes du journal, à plat, récentes d'abord. */
export function napList(naps: Record<IsoDate, Nap[]>): { date: IsoDate; index: number; nap: Nap }[] {
  return Object.entries(naps)
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .flatMap(([date, list]) => list.map((nap, index) => ({ date, index, nap })));
}

/**
 * Ajoute une sieste (`at` = null) ou remplace celle à `at` (date + index d'origine, déplaçable de jour).
 * Les siestes d'un jour restent triées par début.
 */
export function setNap(
  j: Journal, date: IsoDate, nap: Nap, today: IsoDate, at: { date: IsoDate; index: number } | null = null,
): Journal {
  const naps = { ...j.naps };
  if (at) {
    const rest = (naps[at.date] ?? []).filter((_, i) => i !== at.index);
    if (rest.length > 0) naps[at.date] = rest;
    else Reflect.deleteProperty(naps, at.date);
  }
  naps[date] = [...(naps[date] ?? []), { start: nap.start, end: nap.end }].sort(byStart);
  return purge({ ...j, naps }, today);
}

/** Journal sans la sieste n° `index` du `date`. */
export function deleteNap(j: Journal, date: IsoDate, index: number): Journal {
  const naps = { ...j.naps };
  const rest = (naps[date] ?? []).filter((_, i) => i !== index);
  if (rest.length > 0) naps[date] = rest;
  else Reflect.deleteProperty(naps, date);
  return { ...j, naps };
}

/**
 * Nuits oubliées : jours des 7 derniers jours (hors aujourd'hui) sans nuit, plus récents d'abord.
 * Rien tant qu'aucune nuit n'a été saisie, ni avant la première nuit saisie.
 */
export function missingNights(sleep: Record<IsoDate, Night>, today: IsoDate): IsoDate[] {
  const dates = Object.keys(sleep).sort();
  const first = dates[0];
  if (first === undefined) return [];
  const out: IsoDate[] = [];
  for (let i = 1; i <= MISSING_WINDOW; i += 1) {
    const d = addDays(today, -i);
    if (d < first) break;
    if (!(d in sleep)) out.push(d);
  }
  return out;
}

/** Coucher ramené autour de minuit : 23:30 → 1410, 00:30 → 1470 (écart réel 1 h). */
const bedValue = (bed: number): number => (bed < DAY / 2 ? bed + DAY : bed);

const median = (values: number[]): number => {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
};
const mean = (values: number[]): number => values.reduce((a, b) => a + b, 0) / values.length;
const sd = (values: number[]): number => {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
};

/** Heures préremplies : médiane des 7 dernières nuits saisies, sinon 23:00 / 07:00. */
export function defaultNight(sleep: Record<IsoDate, Night>): Night {
  const last = Object.entries(sleep).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 7).map(([, n]) => n);
  const beds = last.flatMap((n) => { const v = parseHm(n.bed); return v === null ? [] : [bedValue(v)]; });
  const wakes = last.flatMap((n) => { const v = parseHm(n.wake); return v === null ? [] : [v]; });
  return {
    bed: beds.length > 0 ? formatHm(Math.round(median(beds))) : '23:00',
    wake: wakes.length > 0 ? formatHm(Math.round(median(wakes))) : '07:00',
  };
}

export type Regularity = 'regular' | 'fair' | 'irregular';
export const REGULARITY_LABEL: Record<Regularity, string> = {
  regular: 'Régulier', fair: 'Assez régulier', irregular: 'Irrégulier',
};

/** Analyse du sommeil sur une période (bornes incluses). Durées et heures en minutes. */
export interface SleepStats {
  start: IsoDate; end: IsoDate;
  /** Jours de la période écoulés (jusqu'à aujourd'hui inclus). */
  days: number;
  nights: number;
  avgNight: number | null; minNight: number | null; maxNight: number | null;
  shortNights: number;
  /** Heure moyenne (minutes depuis minuit) et écart-type en minutes. */
  bedMean: number | null; bedSd: number | null;
  wakeMean: number | null; wakeSd: number | null;
  /** Lever moyen du week-end (réveil samedi ou dimanche) moins celui des autres jours. */
  weekendWakeShift: number | null;
  /** Verdict à partir de 3 nuits. */
  regularity: Regularity | null;
  naps: { count: number; avg: number | null; days: number };
  /** Sommeil total moyen par jour (nuit + siestes du jour), sur les jours avec nuit. */
  avgTotal: number | null;
}

/** Statistiques de sommeil du `start` au `end` (sans dépasser `today`) : durées, horaires, régularité, siestes. */
export function sleepStats(
  sleep: Record<IsoDate, Night>, naps: Record<IsoDate, Nap[]>, start: IsoDate, end: IsoDate, today: IsoDate,
): SleepStats {
  const inRange = (d: IsoDate): boolean => d >= start && d <= end && d <= today;
  const last = end < today ? end : today;
  let days = 0;
  for (let d = start; d <= last; d = addDays(d, 1)) days += 1;

  const nights = Object.entries(sleep)
    .filter(([d]) => inRange(d))
    .flatMap(([date, n]) => {
      const dur = nightMinutes(n);
      const bed = parseHm(n.bed);
      const wake = parseHm(n.wake);
      return dur === null || bed === null || wake === null ? [] : [{ date, dur, bed: bedValue(bed), wake }];
    });
  const napItems = Object.entries(naps)
    .filter(([d]) => inRange(d))
    .flatMap(([date, list]) => list.flatMap((n) => { const m = napMinutes(n); return m === null ? [] : [{ date, m }]; }));

  const durs = nights.map((n) => n.dur);
  const beds = nights.map((n) => n.bed);
  const wakes = nights.map((n) => n.wake);
  const isWeekend = (d: IsoDate): boolean => weekdayOf(d) >= 5;
  const weWakes = nights.filter((n) => isWeekend(n.date)).map((n) => n.wake);
  const wdWakes = nights.filter((n) => !isWeekend(n.date)).map((n) => n.wake);
  const bedSd = beds.length > 0 ? sd(beds) : null;
  const wakeSd = wakes.length > 0 ? sd(wakes) : null;
  const worst = Math.max(bedSd ?? 0, wakeSd ?? 0);
  const napsOf = (d: IsoDate): number => napItems.filter((n) => n.date === d).reduce((a, n) => a + n.m, 0);

  return {
    start, end, days,
    nights: nights.length,
    avgNight: durs.length > 0 ? mean(durs) : null,
    minNight: durs.length > 0 ? Math.min(...durs) : null,
    maxNight: durs.length > 0 ? Math.max(...durs) : null,
    shortNights: durs.filter((d) => d < SHORT_NIGHT).length,
    bedMean: beds.length > 0 ? mean(beds) % DAY : null,
    bedSd,
    wakeMean: wakes.length > 0 ? mean(wakes) : null,
    wakeSd,
    weekendWakeShift: weWakes.length > 0 && wdWakes.length > 0 ? mean(weWakes) - mean(wdWakes) : null,
    regularity: nights.length < 3 ? null : worst <= 30 ? 'regular' : worst <= 60 ? 'fair' : 'irregular',
    naps: {
      count: napItems.length,
      avg: napItems.length > 0 ? mean(napItems.map((n) => n.m)) : null,
      days: new Set(napItems.map((n) => n.date)).size,
    },
    avgTotal: nights.length > 0 ? mean(nights.map((n) => n.dur + napsOf(n.date))) : null,
  };
}

/**
 * Période du bilan sommeil : une semaine, du lundi au dimanche. Les blocs changent le lundi :
 * `cycle` = bloc (A ou B) de la semaine, `null` sans état de cycle.
 */
export interface SleepPeriod { start: IsoDate; end: IsoDate; inProgress: boolean; cycle: CycleId | null }

/** Semaines du bilan sommeil, la plus récente d'abord (en cours comprise), `count` au total. */
export function sleepPeriods(state: CycleState | null, today: IsoDate, count = 8): SleepPeriod[] {
  const monday = mondayOf(today);
  return Array.from({ length: count }, (_, k) => {
    const start = addDays(monday, -7 * k);
    const end = addDays(start, 6);
    return { start, end, inProgress: end >= today, cycle: state ? cycleOn(state, start) : null };
  });
}

/** Début de semaine (lundi à mercredi) : la semaine qui vient de finir, à envoyer (sinon `null`). */
export function freshSleepPeriod(state: CycleState | null, today: IsoDate): SleepPeriod | null {
  if (weekdayOf(today) > 2) return null;
  return sleepPeriods(state, today, 2)[1] ?? null;
}

/** « Semaine A · 07/12 → 13/12 » (sans lettre hors cycle). */
export function periodLabel(p: SleepPeriod): string {
  return `Semaine${p.cycle ? ` ${p.cycle}` : ''} · ${isoToShortFr(p.start)} → ${isoToShortFr(p.end)}`;
}

const sign = (m: number): string => (m >= 0 ? '+' : '−');

/** Écart signé « +1 h 05 », « −20 min ». */
export function formatShift(minutes: number): string {
  return `${sign(minutes)}${formatSleepDuration(minutes)}`;
}

/** « 23 h 10 ± 25 min ». */
export function clockWithSd(mean: number | null, sdMin: number | null): string {
  if (mean === null) return '—';
  return sdMin === null ? formatClock(mean) : `${formatClock(mean)} ± ${formatSleepDuration(sdMin)}`;
}

/** Résumé texte du bilan sommeil, prêt à coller dans une messagerie. */
export function sleepSummaryText(title: string, s: SleepStats, prev: SleepStats | null, advice: string): string {
  const lines = [`Sommeil ${title} · ${String(s.nights)}/${String(s.days)} nuits`];
  if (s.avgNight !== null && s.minNight !== null && s.maxNight !== null) {
    const before = prev?.avgNight != null ? ` (avant ${formatSleepDuration(prev.avgNight)})` : '';
    lines.push(
      `Durée moyenne ${formatSleepDuration(s.avgNight)}${before} · de ${formatSleepDuration(s.minNight)} à ${formatSleepDuration(s.maxNight)} · ${String(s.shortNights)} nuit${s.shortNights > 1 ? 's' : ''} < 7 h`,
    );
    lines.push(
      `Coucher ${clockWithSd(s.bedMean, s.bedSd)} · Lever ${clockWithSd(s.wakeMean, s.wakeSd)}${s.regularity ? ` · ${REGULARITY_LABEL[s.regularity]}` : ''}`,
    );
  } else {
    lines.push('Aucune nuit saisie.');
  }
  if (s.weekendWakeShift !== null) lines.push(`Week-end : lever ${formatShift(s.weekendWakeShift)}`);
  if (s.naps.count > 0 && s.naps.avg !== null) {
    lines.push(
      `Siestes : ${String(s.naps.count)} · ${formatSleepDuration(s.naps.avg)} en moyenne${s.avgTotal !== null ? ` · total moyen ${formatSleepDuration(s.avgTotal)} / jour` : ''}`,
    );
  }
  if (advice.trim() !== '') lines.push(`Consignes du coach : ${advice.trim()}`);
  return lines.join('\n');
}

/** Axe des graphiques : 20 h → 12 h le lendemain (16 h). */
export const AXIS_START = 20 * 60;
export const AXIS_SPAN = 16 * 60;

export type SleepTone = 'good' | 'mid' | 'short';
/** Citron ≥ 7 h, neutre 6–7 h, orange < 6 h. */
export const sleepTone = (minutes: number): SleepTone => (minutes >= SHORT_NIGHT ? 'good' : minutes >= 6 * 60 ? 'mid' : 'short');

/** Barre d'une nuit (clé = date du réveil) : position sur l'axe en minutes depuis 20 h, `null` si non saisie. */
export interface NightBar {
  date: IsoDate;
  bar: { from: number; to: number; minutes: number; tone: SleepTone } | null;
  /** Minutes de sieste ce jour-là (0 si aucune). */
  napMinutes: number;
}

/** Une barre par jour du `start` au `end` : position sur l'axe de la nuit, durée, teinte et siestes. */
export function nightBars(
  sleep: Record<IsoDate, Night>, naps: Record<IsoDate, Nap[]>, start: IsoDate, end: IsoDate,
): NightBar[] {
  const out: NightBar[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const n = sleep[d];
    const dur = n ? nightMinutes(n) : null;
    const bed = n ? parseHm(n.bed) : null;
    const napTotal = (naps[d] ?? []).reduce((a, x) => a + (napMinutes(x) ?? 0), 0);
    if (n === undefined || dur === null || bed === null) {
      out.push({ date: d, bar: null, napMinutes: napTotal });
      continue;
    }
    const from = bedValue(bed) - AXIS_START;
    const clamp = (v: number): number => Math.min(AXIS_SPAN, Math.max(0, v));
    out.push({ date: d, bar: { from: clamp(from), to: clamp(from + dur), minutes: dur, tone: sleepTone(dur) }, napMinutes: napTotal });
  }
  return out;
}

const WEEKDAY_SHORT = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'] as const;

/** « lun. 17 » (jour du réveil). */
export function dayShort(iso: IsoDate): string {
  return `${WEEKDAY_SHORT[weekdayOf(iso)] ?? ''} ${String(Number(iso.slice(8, 10)))}`;
}

/** « Nuit du 29/11 au 30/11 » (clé = date du réveil). */
export function nightLabel(wake: IsoDate): string {
  return `Nuit du ${isoToShortFr(addDays(wake, -1))} au ${isoToShortFr(wake)}`;
}
