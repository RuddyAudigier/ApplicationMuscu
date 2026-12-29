import { todayIso } from './dates';
import { parseEnergy, warmupDetail, type WarmupStep } from './journal';
import type { CycleId, Exercise, Id, IsoDate, IsoDateTime, Performance, PerformanceInput, Session, Variant } from './model';
import { normalizeVariantName } from './names';
import { WEIGHT_STEP, formatDecimal, parseReps, parseRpe, parseWeight, round2 } from './numbers';
import { bestByReps, paretoMask } from './perfTable';
import { partnerOf, validPairs, type SupersetPair } from './supersets';
import { DEFAULT_VARIANT, getDefaultVariant } from './variants';

/** Record d'appui d'une cible, pris à un autre nombre de reps que la série. */
export interface TargetSource { reps: number; weight: number }
/**
 * Cible d'une série, même règle que le badge PR. `weight` : charge à battre à ces reps, `null` sinon.
 * `from` : record à un autre nombre de reps qui fixe la cible.
 * - `weight` et `from` (plus de reps) : record à ces reps battu par `from`, c'est sa charge à battre.
 * - `weight: null`, `from` à moins de reps : l'égaler à ces reps suffit pour un PR.
 * - `weight: null`, `from` à plus de reps : au-dessus de sa charge, prise de données.
 * - `weight: null` sans `from` : aucun record, prise de données.
 */
export interface SerieTarget { reps: number; weight: number | null; from?: TargetSource }
export interface SerieEntry {
  variantKey: string; reps: string; kg: string; rpe: number; target: SerieTarget | null; validated: boolean;
  /** Horodatage de validation (ordre réel des séries pour le compte rendu), `null` si non validée. */
  validatedAt: IsoDateTime | null;
}
export interface WorkoutExercise {
  exerciseId: Id; name: string; plannedSeries: number; stoppedEarly: boolean; series: SerieEntry[];
  /** Énergie de 1 à 10 pour cet exercice (`null` = non renseignée). */
  energy: number | null;
  /** Remarque de séance (ressenti du jour sur cet exercice, texte libre). */
  note: string;
  /** Séries de chauffe (jamais des performances : ni classées, ni envoyées). */
  warmupSets: WarmupSetEntry[];
  /** Partenaire de superset (exerciseId) : une série de chaque en alternance ; `null` sinon. */
  superset: Id | null;
}
/** Série de chauffe en saisie (texte brut). */
export interface WarmupSetEntry { reps: string; kg: string }
/** Élément d'échauffement général de la séance, à cocher ; `block` = groupe affiché (« Haut du corps »). */
export interface WarmupEntry { name: string; detail: string; done: boolean; block: string }
export interface WorkoutState {
  version: 2; sessionId: Id; sessionName: string; cycle: CycleId | null; date: IsoDate; startedAt: IsoDateTime;
  exercises: WorkoutExercise[];
  /** État général de la séance (texte libre). */
  mood: string;
  /** Échauffement général de la séance (vide si aucun). */
  warmup: WarmupEntry[];
}

export type WorkoutAction =
  | { type: 'setField'; ex: number; serie: number; field: 'variantKey' | 'reps' | 'kg'; value: string }
  | { type: 'setField'; ex: number; serie: number; field: 'rpe'; value: number }
  | { type: 'retarget'; ex: number; serie: number; target: SerieTarget | null }
  | { type: 'setTarget'; ex: number; serie: number; target: (SerieTarget & { variantKey: string }) | null }
  /**
   * Reps saisies = ligne du tableau « Mes records » : cible du record ; charge vide = record + 0,5 kg (saisie gardée sinon).
   * Ignorée si la série a changé depuis (reps, variante) ou est validée : un délai en retard ne casse rien.
   */
  | { type: 'fillFromRecord'; ex: number; serie: number; reps: string; variantKey: string; target: SerieTarget | null }
  | { type: 'validate'; ex: number; serie: number; at: IsoDateTime }
  | { type: 'unlock'; ex: number; serie: number }
  | { type: 'addSerie'; ex: number }
  | { type: 'removeSerie'; ex: number; serie: number }
  | { type: 'stopExercise'; ex: number }
  | { type: 'addExercise'; exercise: Exercise; series?: number }
  | { type: 'removeExercise'; ex: number }
  | { type: 'setDate'; date: IsoDate }
  | { type: 'setMood'; mood: string }
  | { type: 'setEnergy'; ex: number; energy: number | null }
  | { type: 'setNote'; ex: number; note: string }
  | { type: 'toggleWarmup'; index: number }
  | { type: 'addWarmupSet'; ex: number }
  | { type: 'setWarmupSet'; ex: number; index: number; field: 'reps' | 'kg'; value: string }
  | { type: 'removeWarmupSet'; ex: number; index: number };

const DEFAULT_RPE = 9;
const DEFAULT_SERIES = 3;

/** Clé de variante d'une série : id si connu, sinon nom. */
const keyOf = (v: Variant): string => v.id ?? v.name;

const defaultKey = (exercise: Exercise | undefined): string =>
  exercise && exercise.variants.length > 0 ? keyOf(getDefaultVariant(exercise.variants)) : DEFAULT_VARIANT;

const emptySerie = (variantKey: string): SerieEntry => ({
  variantKey, reps: '', kg: '', rpe: DEFAULT_RPE, target: null, validated: false, validatedAt: null,
});

/** Exercice de séance avec `series` séries vides sur la variante par défaut. */
const buildExercise = (exerciseId: Id, name: string, series: number, exercise: Exercise | undefined): WorkoutExercise => ({
  exerciseId,
  name,
  plannedSeries: series,
  stoppedEarly: false,
  energy: null,
  note: '',
  warmupSets: [],
  superset: null,
  series: Array.from({ length: series }, () => emptySerie(defaultKey(exercise))),
});

/** Variante (id, nom) d'une clé de série ; clé inconnue → `variantId null`, nom brut. */
export function resolveVariant(exercise: Exercise | undefined, key: string): { variantId: Id | null; variantName: string } {
  const found = exercise?.variants.find(
    (v) => (v.id !== null && v.id === key) || normalizeVariantName(v.name) === normalizeVariantName(key),
  );
  return found ? { variantId: found.id, variantName: found.name } : { variantId: null, variantName: key };
}

/** Nouvelle séance en cours depuis une séance du programme : exercices, échauffement et supersets. */
export function startWorkout(
  session: Session,
  exercises: Exercise[],
  now: Date,
  warmup: WarmupStep[] = [],
  supersets: SupersetPair[] = [],
): WorkoutState {
  const pairs = validPairs(session.exercises.map((e) => e.exerciseId), supersets);
  return {
    version: 2,
    sessionId: session.id,
    sessionName: session.name,
    cycle: session.cycle,
    date: todayIso(now),
    startedAt: now.toISOString(),
    mood: '',
    warmup: warmup.map((w) => ({ name: w.name, detail: warmupDetail(w), done: false, block: w.block })),
    exercises: session.exercises.map((se) => ({
      ...buildExercise(se.exerciseId, se.name, se.series, exercises.find((e) => e.id === se.exerciseId)),
      superset: partnerOf(pairs, se.exerciseId),
    })),
  };
}

/** Reps entier ≥ 1, poids ≥ 0 (`parseWeight`), RPE entier 6–10. */
export function canValidate(s: SerieEntry): boolean {
  const reps = parseReps(s.reps);
  return reps !== null && reps >= 1 && parseWeight(s.kg) !== null && parseRpe(s.rpe) !== null;
}

/** Applique `fn` à l'exercice `ex` ; même objet rendu si rien ne change. */
function updateExercise(
  state: WorkoutState,
  ex: number,
  fn: (e: WorkoutExercise) => WorkoutExercise,
): WorkoutState {
  const current = state.exercises[ex];
  if (!current) return state;
  const next = fn(current);
  if (next === current) return state;
  return { ...state, exercises: state.exercises.map((e, i) => (i === ex ? next : e)) };
}

/** Applique `fn` à la série `serie` de l'exercice `ex` ; même objet rendu si rien ne change. */
function updateSerie(
  state: WorkoutState,
  ex: number,
  serie: number,
  fn: (s: SerieEntry) => SerieEntry,
): WorkoutState {
  return updateExercise(state, ex, (e) => {
    const current = e.series[serie];
    if (!current) return e;
    const next = fn(current);
    if (next === current) return e;
    return { ...e, series: e.series.map((s, i) => (i === serie ? next : s)) };
  });
}

/** Une série validée est verrouillée : `unlock` d'abord. */
const editable = (fn: (s: SerieEntry) => SerieEntry) => (s: SerieEntry): SerieEntry => (s.validated ? s : fn(s));

/** Cible stockée dans la série : sans champ étranger (la variante d'une cible choisie reste à part). */
const copyTarget = ({ reps, weight, from }: SerieTarget): SerieTarget =>
  from ? { reps, weight, from: { reps: from.reps, weight: from.weight } } : { reps, weight };

/**
 * Charge proposée pour une cible : record + 0,5 kg (de quoi le battre), la charge du record à moins
 * de reps (l'égaler suffit), ou de quoi dépasser celui à plus de reps ; `null` sans record.
 */
export function suggestedWeight(target: SerieTarget): number | null {
  const { weight, from } = target;
  if (weight !== null) return round2(weight + WEIGHT_STEP);
  if (!from) return null;
  return from.reps < target.reps ? from.weight : round2(from.weight + WEIGHT_STEP);
}

function trimTrailingPending(series: SerieEntry[]): SerieEntry[] {
  let end = series.length;
  while (end > 0 && series[end - 1]?.validated === false) end -= 1;
  return series.slice(0, end);
}

/**
 * La variante choisie pour une série suit sur les séries suivantes non validées
 * (chacune reste changeable à la main ensuite). Leur cible, liée à l'ancienne variante, est vidée.
 */
function followVariant(state: WorkoutState, ex: number, serie: number, key: string): WorkoutState {
  return updateExercise(state, ex, (e) => {
    if (!e.series.some((s, i) => i > serie && !s.validated && s.variantKey !== key)) return e;
    return {
      ...e,
      series: e.series.map((s, i) => (i > serie && !s.validated && s.variantKey !== key ? { ...s, variantKey: key, target: null } : s)),
    };
  });
}

/** Toutes les modifications de la séance en cours (saisie, validation, séries, exercices, échauffement). */
export function workoutReducer(state: WorkoutState, action: WorkoutAction): WorkoutState {
  switch (action.type) {
    case 'setField': {
      const next = updateSerie(state, action.ex, action.serie, editable((s) =>
        action.field === 'rpe' ? { ...s, rpe: action.value } : { ...s, [action.field]: action.value },
      ));
      return action.field === 'variantKey' && next !== state ? followVariant(next, action.ex, action.serie, action.value) : next;
    }
    case 'retarget':
      // Cible seule (déduite des reps saisies) : ne touche ni aux reps, ni au poids, ni à la variante.
      return updateSerie(state, action.ex, action.serie, editable((s) => ({ ...s, target: action.target })));
    case 'setTarget': {
      const { target } = action;
      const next = updateSerie(state, action.ex, action.serie, editable((s) => {
        if (target === null) return { ...s, target: null };
        // La cible porte sa variante : la série passe sur cette variante (cible et variante cohérentes).
        return {
          ...s,
          target: copyTarget(target),
          variantKey: target.variantKey,
          reps: String(target.reps),
          kg: target.weight === null ? s.kg : String(target.weight),
        };
      }));
      return target !== null && next !== state ? followVariant(next, action.ex, action.serie, target.variantKey) : next;
    }
    case 'fillFromRecord': {
      const { target } = action;
      return updateSerie(state, action.ex, action.serie, editable((s) => {
        if (s.reps !== action.reps || s.variantKey !== action.variantKey) return s;
        if (target === null) return s.target === null ? s : { ...s, target: null };
        // Charge déjà saisie : jamais touchée. Champ vide : la charge proposée par la cible.
        const fill = s.kg.trim() === '' ? suggestedWeight(target) : null;
        return {
          ...s,
          target: copyTarget(target),
          kg: fill === null ? s.kg : formatDecimal(fill),
        };
      }));
    }
    case 'validate':
      return updateSerie(state, action.ex, action.serie, (s) =>
        s.validated || !canValidate(s) ? s : { ...s, validated: true, validatedAt: action.at });
    case 'unlock':
      return updateSerie(state, action.ex, action.serie, (s) => (s.validated ? { ...s, validated: false, validatedAt: null } : s));
    case 'addSerie':
      return updateExercise(state, action.ex, (e) => {
        const last = e.series[e.series.length - 1];
        const key = last?.variantKey ?? DEFAULT_VARIANT;
        return { ...e, stoppedEarly: false, series: [...e.series, emptySerie(key)] };
      });
    case 'removeSerie':
      return updateExercise(state, action.ex, (e) => {
        const s = e.series[action.serie];
        if (!s || s.validated) return e;
        return { ...e, series: e.series.filter((_, i) => i !== action.serie) };
      });
    case 'stopExercise':
      return updateExercise(state, action.ex, (e) => ({ ...e, stoppedEarly: true, series: trimTrailingPending(e.series) }));
    case 'addExercise': {
      const { exercise } = action;
      const added = buildExercise(exercise.id, exercise.name, action.series ?? DEFAULT_SERIES, exercise);
      return { ...state, exercises: [...state.exercises, added] };
    }
    case 'removeExercise': {
      const removed = state.exercises[action.ex];
      if (!removed) return state;
      // Le partenaire de superset continue seul.
      return {
        ...state,
        exercises: state.exercises
          .filter((_, i) => i !== action.ex)
          .map((e) => (e.superset !== null && e.superset === removed.exerciseId ? { ...e, superset: null } : e)),
      };
    }
    case 'setDate':
      return { ...state, date: action.date };
    case 'setMood':
      return { ...state, mood: action.mood };
    case 'setEnergy':
      return updateExercise(state, action.ex, (e) => (e.energy === action.energy ? e : { ...e, energy: action.energy }));
    case 'setNote':
      return updateExercise(state, action.ex, (e) => (e.note === action.note ? e : { ...e, note: action.note }));
    case 'toggleWarmup':
      if (!state.warmup[action.index]) return state;
      return { ...state, warmup: state.warmup.map((w, i) => (i === action.index ? { ...w, done: !w.done } : w)) };
    case 'addWarmupSet':
      return updateExercise(state, action.ex, (e) => ({ ...e, warmupSets: [...e.warmupSets, { reps: '', kg: '' }] }));
    case 'setWarmupSet':
      return updateExercise(state, action.ex, (e) =>
        e.warmupSets[action.index]
          ? { ...e, warmupSets: e.warmupSets.map((w, i) => (i === action.index ? { ...w, [action.field]: action.value } : w)) }
          : e);
    case 'removeWarmupSet':
      return updateExercise(state, action.ex, (e) =>
        e.warmupSets[action.index] ? { ...e, warmupSets: e.warmupSets.filter((_, i) => i !== action.index) } : e);
  }
}

/** Performances à enregistrer : séries validées (et valides) uniquement, dans l'ordre de la séance. */
export function toPerformanceInputs(state: WorkoutState, exercises: Exercise[]): PerformanceInput[] {
  const out: PerformanceInput[] = [];
  for (const we of state.exercises) {
    const exercise = exercises.find((e) => e.id === we.exerciseId);
    we.series.forEach((s, i) => {
      if (!s.validated || !canValidate(s)) return;
      out.push({
        exerciseId: we.exerciseId,
        exerciseName: exercise?.name ?? we.name,
        sessionName: state.sessionName,
        reps: parseReps(s.reps) ?? 0,
        weight: parseWeight(s.kg),
        rpe: parseRpe(s.rpe),
        ...resolveVariant(exercise, s.variantKey),
        serieNumber: i + 1,
        performanceDate: state.date,
      });
    });
  }
  return out;
}

export interface RecordRow { reps: number; weight: number | null; rpe: number | null; date: IsoDate | null }

/** Performance source de chaque ligne du tableau « Mes records » (index 0 = 1 rep), `null` si vide. */
export function recordCells(perfs: Performance[], exerciseId: Id, variant: Variant): (Performance | null)[] {
  return paretoMask(bestByReps(perfs.filter((p) => p.exerciseId === exerciseId), variant));
}

/** Tableau « Mes records » : 30 lignes (1–30 reps), cellules dominées (Pareto) vides. */
export function recordsTable(perfs: Performance[], exerciseId: Id, variant: Variant): RecordRow[] {
  const cells = recordCells(perfs, exerciseId, variant);
  return cells.map((p, i) => ({
    reps: i + 1,
    weight: p?.weight ?? null,
    rpe: p?.rpe ?? null,
    date: p?.performanceDate ?? null,
  }));
}

/**
 * Cible liée aux reps saisies (même variante), même règle que le badge PR (`findPreviousBest`) :
 * - déjà une série à ces reps : battre la plus lourde, ou le record à plus de reps qui la bat
 *   (18 kg à 5 reps battu par 22 kg à 6 reps : il faut plus de 22 kg à 5 reps) ;
 * - sinon, record à moins de reps : l'égaler à ces reps suffit (PR reps ou hybride) ;
 * - sinon, record à plus de reps seulement : prise de données au-dessus de sa charge ;
 * - sinon : prise de données.
 */
export function targetForReps(perfs: Performance[], exerciseId: Id, variant: Variant, repsText: string): SerieTarget | null {
  const reps = parseReps(repsText);
  if (reps === null) return null;
  const best = bestByReps(perfs.filter((p) => p.exerciseId === exerciseId), variant);
  // Lignes non vides de « Mes records » : la charge baisse quand les reps montent.
  const records: TargetSource[] = paretoMask(best).flatMap((p, i) => (p ? [{ reps: i + 1, weight: p.weight ?? 0 }] : []));
  // Le plus proche à plus de reps est le plus lourd d'entre eux.
  const above = records.find((r) => r.reps > reps);
  const exact = best[reps - 1];
  if (exact) {
    const weight = exact.weight ?? 0;
    return above && above.weight >= weight ? { reps, weight: above.weight, from: above } : { reps, weight };
  }
  const from = records.filter((r) => r.reps < reps).pop() ?? above;
  return from ? { reps, weight: null, from } : { reps, weight: null };
}

type Guard = (v: unknown) => boolean;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString: Guard = (v) => typeof v === 'string';
const isNumber: Guard = (v) => typeof v === 'number' && Number.isFinite(v);
const isBoolean: Guard = (v) => typeof v === 'boolean';
const orNull = (g: Guard): Guard => (v) => v === null || g(v);
const isCycle: Guard = (v) => v === 'A' || v === 'B';
const shape = (fields: Record<string, Guard>): Guard => (v) =>
  isRecord(v) && Object.entries(fields).every(([k, g]) => g(v[k]));
const arrayOf = (g: Guard): Guard => (v) => Array.isArray(v) && v.every((x) => g(x));

const isTarget = shape({
  reps: isNumber, weight: orNull(isNumber),
  // Absent des séances sauvegardées avant les cibles appuyées sur un autre record.
  from: (v) => v === undefined || shape({ reps: isNumber, weight: isNumber })(v),
});
const isSerie = shape({
  variantKey: isString, reps: isString, kg: isString, rpe: isNumber, validated: isBoolean,
  validatedAt: orNull(isString), target: orNull(isTarget),
});
const isWarmupEntry: Guard = shape({ name: isString, detail: isString, done: isBoolean });
const isWarmupSet: Guard = shape({ reps: isString, kg: isString });
const isWorkoutState = shape({
  version: (v) => v === 2, sessionId: isString, sessionName: isString, cycle: orNull(isCycle), date: isString,
  startedAt: isString,
  exercises: arrayOf(shape({
    exerciseId: isString, name: isString, plannedSeries: isNumber, stoppedEarly: isBoolean, series: arrayOf(isSerie),
  })),
});

/** Relit une séance en cours sauvegardée (localStorage) : `null` si autre version ou invalide. */
export function parseWorkoutState(raw: unknown): WorkoutState | null {
  if (!isWorkoutState(raw)) return null;
  const r = { ...(raw as object) } as Omit<WorkoutState, 'mood' | 'exercises' | 'warmup'> & {
    form?: unknown; mood?: unknown; warmup?: unknown;
    exercises: (Omit<WorkoutExercise, 'energy' | 'note' | 'warmupSets' | 'superset'> & {
      energy?: unknown; feeling?: unknown; note?: unknown; warmupSets?: unknown; superset?: unknown;
    })[];
  };
  // Séances sauvegardées avant l'état du jour : champs absents → valeurs par défaut ;
  // ancienne forme du jour ignorée, ancien état par exercice converti en énergie.
  Reflect.deleteProperty(r, 'form');
  return {
    ...r,
    mood: isString(r.mood) ? (r.mood as string) : '',
    warmup: Array.isArray(r.warmup)
      ? (r.warmup as unknown[]).filter(isWarmupEntry).map((w) => {
          const e = w as WarmupEntry;
          return { ...e, block: isString(e.block) ? e.block : '' };
        })
      : [],
    exercises: r.exercises.map(({ feeling, ...e }) => ({
      ...e,
      energy: parseEnergy(e.energy, feeling),
      note: isString(e.note) ? (e.note as string) : '',
      warmupSets: Array.isArray(e.warmupSets) ? ((e.warmupSets as unknown[]).filter(isWarmupSet) as WarmupSetEntry[]) : [],
      superset: isString(e.superset) ? (e.superset as string) : null,
    })),
  };
}

/**
 * Superset : index du partenaire de l'exercice `ex` s'il lui reste une série à faire
 * (non arrêté), sinon `null` (l'exercice continue seul).
 */
export function supersetNext(state: WorkoutState, ex: number): number | null {
  const partner = state.exercises[ex]?.superset;
  if (!partner) return null;
  const i = state.exercises.findIndex((e, k) => k !== ex && e.exerciseId === partner);
  const p = state.exercises[i];
  return p && !p.stoppedEarly && p.series.some((s) => !s.validated) ? i : null;
}
