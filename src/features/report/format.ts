import { isoToFr, isoToShortFr, todayIso } from '@/domain/dates';
import { plural } from '@/domain/text';
import { formatDecimal, formatWeight } from '@/domain/numbers';
import type { Report, ReportExercise } from '@/domain/report';
import type { PdfReportModel } from '@/platform/pdf';
import type { RecapImageModel } from '@/platform/shareImage';

export type ReportSerie = Report['exercises'][number]['series'][number];
export type PrKind = NonNullable<ReportSerie['prKind']>;

/** Libellé court du type de PR (sous le badge). */
export const PR_KIND_LABEL: Record<PrKind, string> = {
  charge: 'charge',
  reps: 'reps',
  hybride: 'hybride',
  donnees: 'données',
};

/** Libellé accessible / PDF du type de PR. */
export const PR_KIND_LONG: Record<PrKind, string> = {
  charge: 'record de charge',
  reps: 'record de répétitions',
  hybride: 'record hybride',
  donnees: 'prise de données',
};

/** Pastille d'une série PR (image, PDF) : « PR charge », « Prise de données ». */
const prTag = (kind: PrKind | null): string => (kind === 'donnees' ? 'Prise de données' : kind ? `PR ${PR_KIND_LABEL[kind]}` : 'PR');

/** « Énergie 8/10 » */
const energyLabel = (energy: number): string => `Énergie ${String(energy)}/10`;

const localDate = (iso: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};

const weekday = (iso: string): string => {
  const d = localDate(iso);
  return d ? d.toLocaleDateString('fr-FR', { weekday: 'long' }) : '';
};

/** « lundi 23/11 » */
export function shortDate(iso: string): string {
  const day = weekday(iso);
  return day ? `${day} ${isoToShortFr(iso)}` : isoToShortFr(iso);
}

/** « lundi 23/11/2026 » */
export function longDate(iso: string): string {
  const day = weekday(iso);
  return day ? `${day} ${isoToFr(iso)}` : isoToFr(iso);
}

/** « 52 min », « 1 h 05 » */
export function formatDuration(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${String(m)} min`;
  return `${String(Math.floor(m / 60))} h ${String(m % 60).padStart(2, '0')}`;
}

/** « 4 × 100 kg » */
export function formatPerf(s: Pick<ReportSerie, 'reps' | 'weight'>): string {
  return `${String(s.reps)} × ${formatWeight(s.weight)} kg`;
}

/** « 10 × 40 kg, 5 × 60 kg » ; sans poids : « 10 reps ». */
export function formatWarmupSets(sets: Report['exercises'][number]['warmupSets']): string {
  return sets
    .map((w) => (w.weight === null ? `${String(w.reps)} reps` : `${String(w.reps)} × ${formatWeight(w.weight)} kg`))
    .join(', ');
}

/** « Rotations d'épaules (2 × 15) » */
export const warmupLabel = (w: Report['warmup'][number]): string => (w.detail === '' ? w.name : `${w.name} (${w.detail})`);

/** Séries par classement : PR (dont prises de données), égalées, sous le record. */
function outcomeCounts(r: Report): { pr: number; dataCapture: number; equaled: number; below: number } {
  const all = r.exercises.flatMap((e) => e.series);
  return {
    pr: r.prCount,
    dataCapture: all.filter((s) => s.isPr && s.prKind === 'donnees').length,
    equaled: all.filter((s) => s.status === 'equaled').length,
    below: all.filter((s) => s.status === 'below').length,
  };
}

/** « 4 PR (dont 1 prise de données) » */
function prLabel(r: Report): string {
  const { pr, dataCapture } = outcomeCounts(r);
  const base = plural(pr, 'PR', 'PR');
  return dataCapture > 0 ? `${base} (dont ${plural(dataCapture, 'prise de données', 'prises de données')})` : base;
}

/** « 4 PR (dont 1 prise de données) · 14 séries · 5 exercices » */
export function summaryLine(r: Report): string {
  return [prLabel(r), plural(r.seriesCount, 'série', 'séries'), plural(r.exerciseCount, 'exercice', 'exercices')].join(' · ');
}

/** « 4 PR (dont 1 prise de données) · 2 égalés · 8 sous le record » */
export function outcomeLine(r: Report): string {
  const { equaled, below } = outcomeCounts(r);
  return [prLabel(r), plural(equaled, 'égalé', 'égalés'), `${String(below)} sous le record`].join(' · ');
}

const slug = (v: string): string =>
  v
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '');

/** `compte-rendu-{seance}-{date}.pdf`, sans accents ni caractères spéciaux. */
export function reportFileName(r: Pick<Report, 'title' | 'date'>): string {
  const seance = slug(r.title) || 'seance';
  const date = slug(r.date) || 'date';
  return `compte-rendu-${seance}-${date}.pdf`;
}

/** Contenu du PDF du compte rendu de séance. */
export function reportPdfModel(r: Report, generatedAt: Date = new Date()): PdfReportModel {
  const meta = [
    r.cycle ? `Cycle ${r.cycle}` : 'Hors cycle',
    `Séance du ${longDate(r.date)}`,
    `Durée : ${formatDuration(r.durationMin)}`,
  ];
  if (r.mood.trim() !== '') meta.push(`État général : ${r.mood.trim()}`);
  return {
    title: `Compte rendu · ${r.title}`,
    meta,
    summary: summaryLine(r),
    columns: ['Série', 'Variante', 'Reps × Poids', 'RPE', 'PR'],
    widths: [12, 38, 24, 10, 26],
    warmup: r.warmup.length > 0 ? { heading: 'Échauffement', lines: r.warmup.map(warmupLabel) } : null,
    sections: r.exercises.map((ex) => ({
      heading: ex.energy === null ? ex.name : `${ex.name} · ${energyLabel(ex.energy)}`,
      caption: ex.seriesLabel,
      notes: [
        ...(ex.setup !== '' ? [`Réglage : ${ex.setup}`] : []),
        ...(ex.warmupSets.length > 0 ? [`Chauffe : ${formatWarmupSets(ex.warmupSets)}`] : []),
        ...(ex.note !== '' ? [`Ressenti : ${ex.note}`] : []),
      ],
      rows: ex.series.map((s) => [
        `S${String(s.n)}`,
        s.variant,
        formatPerf(s),
        formatDecimal(s.rpe),
        s.isPr ? prTag(s.prKind) : s.status === 'equaled' ? 'égalé' : '—',
      ]),
    })),
    footer: `MyMuscle · généré le ${isoToFr(todayIso(generatedAt))}`,
  };
}

/** « Mardi 1 décembre 2026 » */
function fullDate(iso: string): string {
  const d = localDate(iso);
  if (!d) return isoToFr(iso);
  const text = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const variantCount = (ex: Pick<ReportExercise, 'series'>): number => new Set(ex.series.map((s) => s.variant)).size;

/** « 4 séries · 2 variantes » (variantes citées à partir de deux ; chacune est écrite sur sa série). */
export function seriesCountLabel(ex: Pick<ReportExercise, 'seriesLabel' | 'series'>): string {
  const variants = variantCount(ex);
  return variants > 1 ? `${ex.seriesLabel} · ${String(variants)} variantes` : ex.seriesLabel;
}

/** `recap-{seance}-{date}.png`, sans accents ni caractères spéciaux. */
export function recapFileName(r: Pick<Report, 'title' | 'date'>): string {
  return reportFileName(r).replace(/^compte-rendu-/, 'recap-').replace(/[.]pdf$/, '.png');
}

/** Image récap à envoyer au coach : tous les exercices, une carte détaillée chacun. */
export function recapImageModel(r: Report): RecapImageModel {
  return {
    dateLine: `${fullDate(r.date)} · ${formatDuration(r.durationMin)}`,
    cycle: r.cycle,
    title: r.title,
    stats: [
      { value: String(r.prCount), label: 'PR', accent: true },
      { value: String(r.seriesCount), label: r.seriesCount > 1 ? 'séries' : 'série', accent: false },
      { value: String(r.exerciseCount), label: r.exerciseCount > 1 ? 'exercices' : 'exercice', accent: false },
    ],
    mood: r.mood.trim() === '' ? null : r.mood.trim(),
    warmup: r.warmup,
    exercises: r.exercises.map((ex) => ({
      name: ex.name,
      // Plusieurs variantes : chacune sur sa série plutôt que toutes dans le titre.
      variant: variantCount(ex) > 1 ? '' : ex.variant,
      energy: ex.energy,
      setup: ex.setup,
      warmups: ex.warmupSets.map((w) => formatWarmupSets([w])),
      series: ex.series.map((s) => ({
        n: s.n,
        perf: formatPerf(s),
        variant: variantCount(ex) > 1 ? s.variant : '',
        rpe: `RPE ${formatDecimal(s.rpe)}`,
        tag: s.isPr
          ? { text: prTag(s.prKind), kind: 'pr' as const }
          : s.status === 'equaled'
            ? { text: 'égalé', kind: 'equaled' as const }
            : { text: '—', kind: 'none' as const },
      })),
      note: ex.note,
    })),
    footerLeft: outcomeLine(r),
    footerRight: r.cycle ? `Cycle ${r.cycle}` : 'Hors cycle',
  };
}
