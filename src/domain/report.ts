import { parseDateToIso, performanceTimestamp, todayIso } from './dates';
import { setupText, toWarmupSets, type SessionLog, type Setups, type WarmupSet } from './journal';
import type { CycleId, Exercise, Id, IsoDate, Performance } from './model';
import { parseReps, parseWeight } from './numbers';
import { buildHistoryIndex, classify, findPreviousBest } from './records';
import { variantLabel } from './variants';
import { type WorkoutState, canValidate, resolveVariant } from './workout';

/** Type de PR ; `donnees` = prise de données (première série à ce nombre de reps ou avec cette variante). */
export type ReportPrKind = 'charge' | 'reps' | 'hybride' | 'donnees';
/** Classement d'une série face à l'historique (`null` : compte rendu ancien, non renseigné). */
type ReportSerieStatus = 'pr' | 'equaled' | 'below';
export interface ReportSerie {
  n: number; variant: string; reps: number; weight: number; rpe: number; isPr: boolean; prKind: ReportPrKind | null;
  status: ReportSerieStatus | null;
}
export interface ReportExercise { exerciseId: Id; name: string; seriesLabel: string; energy: number | null; series: ReportSerie[];
  /** Séries de chauffe valides (hors PR, hors performances). */
  warmupSets: WarmupSet[];
  /** Variante(s) des séries faites (« Classique », « Pause 2 temps »), `''` si aucune série. */
  variant: string;
  /** Remarque de standardisation de la variante utilisée (« banc cran 3 »), `''` si aucune. */
  setup: string;
  /** Remarque de séance (ressenti du jour), `''` si aucune. */
  note: string;
}
export interface Report {
  title: string; cycle: CycleId | null; date: IsoDate; durationMin: number;
  /** PR, prises de données comprises. */
  prCount: number; seriesCount: number; exerciseCount: number; exercises: ReportExercise[];
  /** Compte rendu du journal lié (`null` tant que non créé). */
  logId: string | null;
  mood: string;
  /** Échauffement général fait. */
  warmup: { name: string; detail: string }[];
}

interface Pending {
  exIndex: number; n: number; rpe: number; order: number; perf: Omit<Performance, 'createdAt'>;
}

/** « 2 séries » : le nombre de séries faites suffit, même si l'exercice a été arrêté plus tôt. */
const seriesLabel = (count: number): string => `${String(count)} ${count > 1 ? 'séries' : 'série'}`;

/** Variantes distinctes des séries, dans l'ordre (« Classique / Pause 2 temps »). */
const variantsLabel = (series: ReportSerie[]): string => [...new Set(series.map((s) => s.variant))].join(' / ');

const localMidnight = (iso: IsoDate): number => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};

/**
 * Séries validées classées face à l'historique (voir `buildReport`), par index d'exercice de la séance.
 * Sert aussi aux badges PR en direct : séance et compte rendu concordent toujours.
 */
export function classifyWorkout(
  state: WorkoutState,
  history: Performance[],
  exercises: Exercise[],
): { byExercise: Map<number, ReportSerie[]>; prCount: number; seriesCount: number } {
  const start = Date.parse(state.startedAt);
  const pending: Pending[] = [];
  state.exercises.forEach((we, exIndex) => {
    const exercise = exercises.find((e) => e.id === we.exerciseId);
    we.series.forEach((s, i) => {
      if (!s.validated || !canValidate(s)) return;
      const validatedAt = s.validatedAt === null ? Number.NaN : Date.parse(s.validatedAt);
      pending.push({
        exIndex, n: i + 1, rpe: s.rpe, order: Number.isFinite(validatedAt) ? validatedAt : Number.POSITIVE_INFINITY,
        perf: {
          id: `report-${String(pending.length)}`,
          exerciseId: we.exerciseId,
          exerciseName: exercise?.name ?? we.name,
          sessionName: state.sessionName,
          reps: parseReps(s.reps) ?? 0,
          weight: parseWeight(s.kg) ?? 0,
          rpe: s.rpe,
          ...resolveVariant(exercise, s.variantKey),
          serieNumber: i + 1,
          performanceDate: state.date,
        },
      });
    });
  });
  // Tri stable : ordre de validation, puis ordre de la séance.
  pending.sort((a, b) => a.order - b.order);

  const workoutStart = Math.min(...[start, ...pending.map((p) => p.order)].filter(Number.isFinite));
  const before: Performance[] = [];
  let latest = Number.NEGATIVE_INFINITY;
  for (const h of history) {
    const day = parseDateToIso(h.performanceDate);
    const ts = performanceTimestamp(h);
    if (day === null || ts === null) continue;
    if (day < state.date || (day === state.date && ts < workoutStart)) {
      before.push(h);
      latest = Math.max(latest, ts);
    }
  }
  // Horodatages des séries : strictement après tout l'historique retenu, dans le jour de la séance.
  const midnight = localMidnight(state.date);
  const startSameDay = todayIso(new Date(workoutStart)) === state.date ? workoutStart : midnight;
  const base = Math.max(midnight, startSameDay, latest + 1);
  const dated = pending.map((p, k) => {
    const at = base + k + 1;
    return { ...p, at, perf: { ...p.perf, createdAt: new Date(at).toISOString() } };
  });

  // Un seul index : le filtre `timestamp < atTimestamp` ne garde que les séries antérieures.
  const index = buildHistoryIndex([...before, ...dated.map((p) => p.perf)]);
  const byExercise = new Map<number, ReportSerie[]>();
  let prCount = 0;
  for (const p of dated) {
    const weight = p.perf.weight ?? 0;
    const ref = findPreviousBest(index, p.perf.exerciseId, p.perf, { atTimestamp: p.at });
    const c = classify({ reps: p.perf.reps, weight }, ref);
    const capture = c.improvementStatus === 'data-capture';
    const isPr = c.improvementStatus === 'improved' || capture;
    const prKind: ReportPrKind | null = !isPr
      ? null
      : capture ? 'donnees' : c.isHybridPr ? 'hybride' : c.isRepsPr ? 'reps' : 'charge';
    const status: ReportSerieStatus = isPr ? 'pr' : c.improvementStatus === 'equaled' ? 'equaled' : 'below';
    if (isPr) prCount += 1;
    const list = byExercise.get(p.exIndex) ?? [];
    list.push({ n: p.n, variant: variantLabel(p.perf.variantName), reps: p.perf.reps, weight, rpe: p.rpe, isPr, prKind, status });
    byExercise.set(p.exIndex, list);
  }

  return { byExercise, prCount, seriesCount: pending.length };
}

/**
 * Compte rendu de fin de séance.
 *
 * - Les séries validées sont traitées dans l'ordre réel de validation (`validatedAt`), à défaut
 *   dans l'ordre de la séance ; chacune est comparée à l'historique + aux séries précédentes.
 * - Début de séance W = min(`startedAt`, premier `validatedAt`). Une ligne d'historique compte si
 *   sa date est antérieure à `state.date`, ou si elle est du même jour avec un horodatage < W.
 * - Une prise de données (aucune référence comparable) compte comme un PR.
 *
 * Précondition stricte : `history` ne doit PAS contenir les performances de cette séance
 * (l'appelant les filtre) ; aucune marque ne permet de les reconnaître ici.
 * `setups` : remarques de standardisation du journal (réglage commun puis celui de la variante utilisée).
 */
export function buildReport(
  state: WorkoutState,
  history: Performance[],
  exercises: Exercise[],
  now: Date = new Date(),
  setups: Setups = {},
): Report {
  const start = Date.parse(state.startedAt);
  const { byExercise, prCount, seriesCount } = classifyWorkout(state, history, exercises);

  const reportExercises: ReportExercise[] = [];
  state.exercises.forEach((we, exIndex) => {
    const series = byExercise.get(exIndex) ?? [];
    const warmupSets = toWarmupSets(we.warmupSets);
    const note = we.note.trim();
    // Même règle que `logFromWorkout` : séries validées, chauffe valide, énergie ou remarque (échauffement seul : « 0 série »).
    if (series.length === 0 && warmupSets.length === 0 && we.energy === null && note === '') return;
    const name = exercises.find((e) => e.id === we.exerciseId)?.name ?? we.name;
    series.sort((x, y) => x.n - y.n);
    // Réglage commun + celui de la variante de la dernière série faite (sinon de la série prévue).
    const done = we.series.filter((s) => s.validated && canValidate(s));
    const variantKey = (done[done.length - 1] ?? we.series[0])?.variantKey ?? '';
    reportExercises.push({
      exerciseId: we.exerciseId, name, seriesLabel: seriesLabel(series.length), energy: we.energy, series, warmupSets,
      variant: variantsLabel(series), setup: setupText(setups, we.exerciseId, variantKey), note,
    });
  });

  return {
    title: state.sessionName,
    cycle: state.cycle,
    date: state.date,
    durationMin: Number.isFinite(start) ? Math.max(0, Math.round((now.getTime() - start) / 60_000)) : 0,
    prCount,
    seriesCount,
    exerciseCount: reportExercises.length,
    exercises: reportExercises,
    logId: null,
    mood: state.mood,
    warmup: state.warmup.filter((w) => w.done).map((w) => ({ name: w.name, detail: w.detail })),
  };
}

/** Séance passée retrouvée dans l'historique : un jour, un nom de séance. */
export interface PastSession { date: IsoDate; sessionName: string }

/** Séances d'un jour (performances hors records importés, puis comptes rendus du journal), dans l'ordre. */
export function sessionsOn(date: IsoDate, perfs: Performance[], logs: SessionLog[]): PastSession[] {
  const names: string[] = [];
  const ordered = perfs
    .filter((p) => p.performanceDate === date && !p.isBaseline)
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.serieNumber - b.serieNumber);
  for (const p of ordered) if (!names.includes(p.sessionName)) names.push(p.sessionName);
  for (const l of logs) if (l.date === date && !names.includes(l.sessionName)) names.push(l.sessionName);
  return names.map((sessionName) => ({ date, sessionName }));
}

/**
 * Compte rendu d'une séance passée, reconstitué : séries = performances du jour pour cette séance
 * (classées contre l'historique antérieur), énergie / ressenti / chauffe / état général = journal.
 * `null` si rien n'est retrouvé. Durée : de la première à la dernière série enregistrée.
 */
export function reportFromHistory(
  session: PastSession, perfs: Performance[], exercises: Exercise[], logs: SessionLog[], setups: Setups = {},
): Report | null {
  const mine = (p: Performance): boolean =>
    p.performanceDate === session.date && p.sessionName === session.sessionName && !p.isBaseline;
  const own = perfs.filter(mine)
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.serieNumber - b.serieNumber);
  const log = logs.find((l) => l.date === session.date && l.sessionName === session.sessionName) ?? null;
  if (own.length === 0 && !log) return null;

  const stamps = own.flatMap((p) => (p.createdAt ? [Date.parse(p.createdAt)] : [])).filter(Number.isFinite);
  const first = stamps.length > 0 ? Math.min(...stamps) : Date.parse(`${session.date}T12:00:00`);
  const last = stamps.length > 0 ? Math.max(...stamps) : first;

  const byExercise = new Map<string, Performance[]>();
  for (const p of own) {
    const key = p.exerciseId ?? p.exerciseName;
    byExercise.set(key, [...(byExercise.get(key) ?? []), p]);
  }
  // Ordre de la séance : celui du journal. Les séries d'une séance partagent le même `created_at`
  // (envoi groupé) : leur ordre seul ne dit rien de l'ordre des exercices. Le reste suit, à la fin.
  const order: string[] = [];
  for (const e of log?.exercises ?? []) if (!order.includes(e.exerciseId)) order.push(e.exerciseId);
  for (const key of byExercise.keys()) if (!order.includes(key)) order.push(key);

  const state: WorkoutState = {
    version: 2,
    sessionId: log?.sessionId ?? '',
    sessionName: session.sessionName,
    cycle: log?.cycle ?? null,
    date: session.date,
    startedAt: new Date(first).toISOString(),
    mood: log?.mood ?? '',
    warmup: (log?.warmupDone ?? []).map((w) => ({ name: w.name, detail: w.detail, done: true, block: '' })),
    exercises: order.map((key) => {
      const list = byExercise.get(key) ?? [];
      const entry = log?.exercises.find((e) => e.exerciseId === key);
      return {
        exerciseId: key,
        name: list[0]?.exerciseName ?? entry?.name ?? key,
        plannedSeries: list.length,
        stoppedEarly: false,
        superset: null,
        energy: entry?.energy ?? null,
        note: entry?.note ?? '',
        warmupSets: (entry?.warmupSets ?? []).map((w) => ({ reps: String(w.reps), kg: w.weight === null ? '' : String(w.weight) })),
        series: list.map((p) => ({
          variantKey: p.variantId ?? p.variantName,
          reps: String(p.reps),
          kg: p.weight === null ? '0' : String(p.weight),
          rpe: p.rpe ?? 9,
          target: null,
          validated: true,
          validatedAt: p.createdAt,
        })),
      };
    }),
  };
  const history = perfs.filter((p) => !mine(p));
  const report = buildReport(state, history, exercises, new Date(last), setups);
  return { ...report, logId: log?.id ?? null };
}

/**
 * Lignes de performances d'un exercice du compte rendu, dans l'ordre de ses séries (même tri que
 * `reportFromHistory`). `null` si elles ne concordent pas (séance pas encore envoyée, doublon) :
 * on ne corrige jamais une ligne au hasard.
 */
export function reportSeriesRows(report: Report, exIndex: number, perfs: Performance[]): Performance[] | null {
  const ex = report.exercises[exIndex];
  if (!ex) return null;
  const rows = perfs
    .filter((p) => p.performanceDate === report.date && p.sessionName === report.title && !p.isBaseline
      && (p.exerciseId ?? p.exerciseName) === ex.exerciseId)
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.serieNumber - b.serieNumber);
  if (rows.length !== ex.series.length) return null;
  const same = rows.every((p, k) => {
    const s = ex.series[k];
    return s !== undefined && p.reps === s.reps && (p.weight ?? 0) === s.weight;
  });
  return same ? rows : null;
}

/**
 * Séries du compte rendu reclassées après correction : séries, PR et variantes relus depuis
 * l'historique ; le reste (état général, énergie, ressenti, chauffe, durée) est gardé.
 */
export function withRefreshedSeries(report: Report, perfs: Performance[], exercises: Exercise[], logs: SessionLog[]): Report {
  const fresh = reportFromHistory({ date: report.date, sessionName: report.title }, perfs, exercises, logs);
  if (!fresh) return report;
  const rank = (list: ReportExercise[], i: number): number =>
    list.slice(0, i).filter((x) => x.exerciseId === list[i]?.exerciseId).length;
  return {
    ...report,
    prCount: fresh.prCount,
    seriesCount: fresh.seriesCount,
    exercises: report.exercises.map((e, i) => {
      const f = fresh.exercises.filter((x) => x.exerciseId === e.exerciseId)[rank(report.exercises, i)];
      return f ? { ...e, series: f.series, seriesLabel: f.seriesLabel, variant: f.variant } : e;
    }),
  };
}
