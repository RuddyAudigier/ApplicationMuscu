import type { BlockComparison, BlockRange, BlockReview } from '@/domain/blockReview';
import { isoToFr, isoToShortFr, todayIso } from '@/domain/dates';
import type { IsoDate } from '@/domain/model';
import { normalizeVariantName } from '@/domain/names';
import { formatDecimal, formatWeight } from '@/domain/numbers';
import type { RecentPr } from '@/domain/records';
import { DEFAULT_VARIANT, variantLabel } from '@/domain/variants';
import type { PdfReportModel } from '@/platform/pdf';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « 2 nov. » */
export function dayMonth(iso: IsoDate): string {
  return `${String(Number(iso.slice(8, 10)))} ${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''}`.trim();
}

/** « Cycle A · 2 nov. → 15 nov. » */
export const blockLabel = (b: BlockRange): string => `Cycle ${b.cycle} · ${dayMonth(b.start)} → ${dayMonth(b.end)}`;

/** « Développé couché · Pause » (variante par défaut omise). */
export const prLabel = (pr: RecentPr): string => {
  const variant = normalizeVariantName(pr.variantName) === normalizeVariantName(DEFAULT_VARIANT)
    ? ''
    : ` · ${variantLabel(pr.variantName)}`;
  return `${pr.exerciseName}${variant}${pr.kind === 'donnees' ? ' · prise de données' : ''}`;
};

/** « 7,5/10 » */
export const energyValue = (average: number): string => `${formatDecimal(average)}/10`;
/** « 6 × 92,5 kg ». */
export const prValue = (pr: RecentPr): string => `${String(pr.reps)} × ${formatWeight(pr.weight)} kg`;

/** Écart signé « +2 », « −0,6 », « = » ; vide si une valeur manque. */
export function deltaLabel(now: number | null, before: number | null): string {
  if (now === null || before === null) return '';
  const d = Math.round((now - before) * 10) / 10;
  if (d === 0) return '=';
  return `${d > 0 ? '+' : '−'}${formatDecimal(Math.abs(d))}`;
}

/** Sens de l'écart, pour la couleur : `up`, `down` ou `same`. */
export function deltaTrend(now: number | null, before: number | null): 'up' | 'down' | 'same' {
  if (now === null || before === null) return 'same';
  const d = Math.round((now - before) * 10) / 10;
  return d > 0 ? 'up' : d < 0 ? 'down' : 'same';
}

/** « 5 (bloc préc. : 3, +2) » */
const vsLabel = (now: string, before: string, delta: string): string =>
  `${now} (bloc préc. : ${before}${delta === '' ? '' : `, ${delta}`})`;

/** Nom du PDF du bilan de bloc. */
export const reviewFileName = (b: BlockRange): string => `bilan-bloc-${b.cycle}-${b.start}.pdf`;

/** Contenu du PDF du bilan de bloc. */
export function reviewPdfModel(
  block: BlockRange,
  r: BlockReview,
  note: string,
  comparison: BlockComparison | null = null,
  generatedAt: Date = new Date(),
): PdfReportModel {
  const sections: PdfReportModel['sections'] = [];
  const add = (heading: string, caption: string, rows: string[][]): void => {
    if (rows.length > 0) sections.push({ heading, caption, rows });
  };
  if (comparison) {
    const c = comparison;
    const energy = (v: number | null): string => (v === null ? '—' : energyValue(v));
    add(`Face au ${blockLabel(c.previous)}`, '', [
      ['Séances faites', vsLabel(String(c.sessionsDone.now), String(c.sessionsDone.before), deltaLabel(c.sessionsDone.now, c.sessionsDone.before))],
      ['PR', vsLabel(String(c.prs.now), String(c.prs.before), deltaLabel(c.prs.now, c.prs.before))],
      ['Énergie moyenne', vsLabel(energy(c.blockEnergy.now), energy(c.blockEnergy.before), deltaLabel(c.blockEnergy.now, c.blockEnergy.before))],
      ...c.energies.map((e) => [`Énergie · ${e.exercise}`, vsLabel(energyValue(e.now), energyValue(e.before), deltaLabel(e.now, e.before))]),
      ...c.stalled.map((n) => [`Sans PR depuis 2 blocs ${c.previous.cycle}`, n]),
    ]);
  }
  add('Records', String(r.prs.length), r.prs.map((pr) => [prLabel(pr), `${prValue(pr)} · ${isoToShortFr(pr.date)}`]));
  add('Sans PR', String(r.exercisesWithoutPr.length), r.exercisesWithoutPr.map((n) => [n, '']));
  add(
    'Énergie par exercice',
    r.blockEnergy === null ? '' : `Moyenne du bloc : ${energyValue(r.blockEnergy)}`,
    r.energies.map((e) => [e.exercise, energyValue(e.average)]),
  );
  add('Ressentis par exercice', '', r.notes.flatMap((n) =>
    n.items.map((it) => [n.exercise, `${isoToShortFr(it.date)} · ${it.note}`])));
  add('États généraux', '', r.moods.map((m) => [`${isoToShortFr(m.date)} · ${m.sessionName}`, m.mood]));
  if (note.trim() !== '') add('Ressenti du bloc', '', [[note.trim(), '']]);
  const skipped = r.sessionsSkipped;
  const missed = r.sessionsMissed;
  return {
    title: `Bilan du bloc · Cycle ${block.cycle}`,
    meta: [`Du ${isoToFr(block.start)} au ${isoToFr(block.end)}`],
    summary: `${String(r.sessionsDone)}/${String(r.sessionsPlanned)} séances · ${String(skipped)} sautée${skipped > 1 ? 's' : ''} · ${String(missed)} manquée${missed > 1 ? 's' : ''} · ${String(r.prs.length)} PR`,
    columns: ['Élément', 'Détail'],
    widths: [45, 55],
    sections,
    footer: `MyMuscle · généré le ${isoToFr(todayIso(generatedAt))}`,
  };
}
