import type { IsoDate, Performance } from './model';

const pad = (n: number): string => String(n).padStart(2, '0');
const fmt = (y: number, m: number, d: number): IsoDate => `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;

function buildIso(y: number, m: number, d: number): IsoDate | null {
  if (m < 1 || m > 12 || d < 1) return null;
  const probe = new Date(y, m - 1, d);
  if (probe.getFullYear() !== y || probe.getMonth() !== m - 1 || probe.getDate() !== d) return null;
  return fmt(y, m, d);
}

/** Date ISO, française (« 05/12/2026 ») ou lisible par `Date` vers `AAAA-MM-JJ` ; `null` si invalide. */
export function parseDateToIso(v: unknown): IsoDate | null {
  if (typeof v !== 'string') return null;
  const raw = v.trim();
  if (raw === '') return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(raw);
  if (iso) return buildIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:\s+.*)?$/.exec(raw);
  if (fr) return buildIso(Number(fr[3]), Number(fr[2]), Number(fr[1]));
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return fmt(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** Jour local de `now` (injectable). */
export function todayIso(now: Date = new Date()): IsoDate {
  return fmt(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `AAAA-MM-JJ` vers « JJ/MM/AAAA » (texte inchangé s'il n'est pas ISO). */
export function isoToFr(iso: IsoDate): string {
  if (!ISO_RE.test(iso)) return iso;
  const [y = '', m = '', d = ''] = iso.split('-');
  return d + '/' + m + '/' + y;
}

/** `AAAA-MM-JJ` vers « JJ/MM » (texte inchangé s'il n'est pas ISO). */
export function isoToShortFr(iso: IsoDate): string {
  if (!ISO_RE.test(iso)) return iso;
  const [, m = '', d = ''] = iso.split('-');
  return d + '/' + m;
}

/** `AAAA-MM-JJ` strict (forme seulement : ni le mois ni le jour ne sont vérifiés). */
export const isIsoDate = (v: string): boolean => ISO_RE.test(v);

const DAY_MS = 86_400_000;

/** Numéro de jour calendaire (UTC des composantes : insensible aux changements d'heure). */
export const toDayNumber = (iso: IsoDate): number => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
};

export const fromDayNumber = (n: number): IsoDate => new Date(n * DAY_MS).toISOString().slice(0, 10);

/** 0 = lundi … 6 = dimanche, d'un numéro de jour (le jour 0, 1970-01-01, est un jeudi). */
export const weekdayOfNumber = (n: number): number => (((n + 3) % 7) + 7) % 7;

/** Date ISO décalée de `n` jours. */
export const addDays = (iso: IsoDate, n: number): IsoDate => fromDayNumber(toDayNumber(iso) + n);
/** Jours de `from` à `to` (négatif si `to` est avant). */
export const daysBetween = (from: IsoDate, to: IsoDate): number => toDayNumber(to) - toDayNumber(from);
/** 0 = lundi … 6 = dimanche. */
export const weekdayOf = (iso: IsoDate): number => weekdayOfNumber(toDayNumber(iso));
/** Lundi de la semaine de `iso`. */
export const mondayOf = (iso: IsoDate): IsoDate => addDays(iso, -weekdayOf(iso));

/** Minuit local de `iso` (affichage, notifications). */
export const toLocalDate = (iso: IsoDate): Date => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] as const;
export const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
] as const;

/** « mardi » */
export const weekdayName = (iso: IsoDate): string => (WEEKDAYS[weekdayOf(iso)] ?? '').toLowerCase();

const WEEKDAYS_SHORT = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'] as const;
/** « lun. » */
export const weekdayShort = (iso: IsoDate): string => WEEKDAYS_SHORT[weekdayOf(iso)] ?? '';

/** « Samedi 19 décembre » */
export function longDate(iso: IsoDate): string {
  const [, m = 1, d = 1] = iso.split('-').map(Number);
  return `${WEEKDAYS[weekdayOf(iso)] ?? ''} ${String(d)} ${MONTHS[m - 1] ?? ''}`;
}

/** « Samedi 19 décembre 2026 » (texte inchangé s'il n'est pas ISO). */
export const fullDate = (iso: IsoDate): string => (isIsoDate(iso) ? `${longDate(iso)} ${iso.slice(0, 4)}` : iso);

/** Comparateur de dates ISO pour `sort`. */
export function compareIso(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Horodatage : createdAt si même jour local que performanceDate, sinon minuit local. */
export function performanceTimestamp(
  p: Pick<Performance, 'performanceDate' | 'createdAt'>,
): number | null {
  const day = parseDateToIso(p.performanceDate);
  if (day === null) return null;
  if (p.createdAt) {
    const ts = Date.parse(p.createdAt);
    if (Number.isFinite(ts) && ts > 0 && todayIso(new Date(ts)) === day) return ts;
  }
  return toLocalDate(day).getTime();
}
