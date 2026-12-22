import type { Id, IsoDate, IsoDateTime } from './model';
import { addDays, weekdayOf } from './planning';
import { isoToShortFr } from './dates';

/*
 * Suivi nutrition : captures (appli de suivi, photo du repas) envoyées jour par jour, plusieurs par
 * jour possibles. L'athlète les ajoute et les supprime, son coach les regarde.
 */

export interface NutritionCapture {
  id: Id;
  day: IsoDate;
  createdAt: IsoDateTime;
  /** Adresse d'affichage (lien temporaire ou image locale) ; `null` si l'image est introuvable. */
  url: string | null;
}

export interface CaptureDay { day: IsoDate; captures: NutritionCapture[] }

/** Un jour par ligne, du plus récent au plus ancien, de `to` à `from` compris ; captures dans l'ordre d'ajout. */
export function captureDays(captures: NutritionCapture[], from: IsoDate, to: IsoDate): CaptureDay[] {
  const byDay = new Map<IsoDate, NutritionCapture[]>();
  for (const c of [...captures].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    byDay.set(c.day, [...(byDay.get(c.day) ?? []), c]);
  }
  const out: CaptureDay[] = [];
  for (let day = to; day >= from; day = addDays(day, -1)) out.push({ day, captures: byDay.get(day) ?? [] });
  return out;
}

const SHORT_DAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'] as const;

/** « lun. 21/12 » */
export const shortDayLabel = (iso: IsoDate): string => `${SHORT_DAYS[weekdayOf(iso)] ?? ''} ${isoToShortFr(iso)}`;
