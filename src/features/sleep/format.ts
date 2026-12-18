import {
  clockWithSd,
  dayShort,
  formatShift,
  formatSleepDuration,
  REGULARITY_LABEL,
  type NightBar,
  type SleepPeriod,
  type SleepStats,
} from '@/domain/sleep';
import { isoToShortFr } from '@/domain/dates';
import type { SleepImageModel } from '@/platform/sleepImage';

const dur = (m: number | null): string => (m === null ? '—' : formatSleepDuration(m));

/** Évolution « 7 h 05 → 7 h 30 » face à la période précédente (vide si incomparable). */
function trend(now: number | null, before: number | null | undefined): string {
  return now === null || before == null ? '' : ` (avant ${formatSleepDuration(before)})`;
}

/** Tuiles : durée moyenne, régularité, nuits courtes, nuits saisies. */
export function statTiles(s: SleepStats): { value: string; label: string; accent: boolean }[] {
  return [
    { value: dur(s.avgNight), label: 'durée moyenne', accent: true },
    { value: s.regularity ? REGULARITY_LABEL[s.regularity] : '—', label: 'régularité', accent: false },
    { value: String(s.shortNights), label: s.shortNights > 1 ? 'nuits < 7 h' : 'nuit < 7 h', accent: false },
    { value: `${String(s.nights)}/${String(s.days)}`, label: 'nuits saisies', accent: false },
  ];
}

/** Lignes détaillées « libellé · valeur ». */
export function statLines(s: SleepStats, prev: SleepStats | null = null): { label: string; value: string }[] {
  const out = [
    { label: 'Durée moyenne', value: `${dur(s.avgNight)}${trend(s.avgNight, prev?.avgNight)}` },
  ];
  if (s.minNight !== null && s.maxNight !== null) {
    out.push({ label: 'Plus courte · plus longue', value: `${dur(s.minNight)} · ${dur(s.maxNight)}` });
  }
  out.push(
    { label: 'Coucher', value: clockWithSd(s.bedMean, s.bedSd) },
    { label: 'Lever', value: clockWithSd(s.wakeMean, s.wakeSd) },
  );
  if (s.weekendWakeShift !== null) out.push({ label: 'Lever le week-end', value: formatShift(s.weekendWakeShift) });
  if (s.naps.count > 0) {
    out.push({
      label: 'Siestes',
      value: `${String(s.naps.count)} · ${dur(s.naps.avg)} en moyenne`,
    });
  }
  if (s.avgTotal !== null && s.naps.count > 0) {
    out.push({ label: 'Total moyen (nuit + siestes)', value: dur(s.avgTotal) });
  }
  return out;
}

/** Lignes du graphique des nuits pour l'image du bilan. */
export function barRows(bars: NightBar[]): SleepImageModel['bars'] {
  return bars.map((b) => ({
    label: dayShort(b.date),
    night: b,
    duration: b.bar ? formatSleepDuration(b.bar.minutes) : '—',
    nap: b.napMinutes > 0 ? `+${formatSleepDuration(b.napMinutes)}` : '',
  }));
}

/** Contenu de l'image du bilan sommeil. */
export function sleepImageModel(
  period: SleepPeriod, s: SleepStats, prev: SleepStats | null, bars: NightBar[], advice: string,
): SleepImageModel {
  return {
    title: `Sommeil · semaine${period.cycle ? ` ${period.cycle}` : ''}`,
    dateLine: `${isoToShortFr(period.start)} → ${isoToShortFr(period.end)}`,
    stats: statTiles(s).slice(0, 3),
    lines: statLines(s, prev),
    bars: barRows(bars),
    advice,
  };
}

/** Nom du PNG du bilan sommeil. */
export const sleepFileName = (p: SleepPeriod): string => `sommeil-${p.start}-${p.end}.png`;
