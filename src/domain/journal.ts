import type { CycleId, Id, IsoDate } from './model';
import type { Nap, Night } from './sleep';
import type { SupersetPair } from './supersets';
import { parseReps, parseWeight } from './numbers';
import type { Report } from './report';
import type { Tracking } from './tracking';
import type { WorkoutState } from './workout';

/** Énergie d'un exercice : 1 (faible, proche de la blessure) à 10 (je vais forcément faire un PR). */
export const ENERGY_MAX = 10;

/** Palier d'affichage : 1–3 alerte, 4–7 neutre, 8–10 haut. */
export function energyLevel(energy: number): 'low' | 'mid' | 'high' {
  return energy <= 3 ? 'low' : energy >= 8 ? 'high' : 'mid';
}

/** Anciens états par exercice, convertis en énergie à la relecture des données enregistrées. */
const LEGACY_FEELING_ENERGY: Record<string, number> = { fatigue: 3, mou: 2, motive: 7, energique: 9 };

/**
 * Énergie d'un exercice (entier 1–10) relue depuis des données quelconques : `energy` si valide,
 * sinon conversion de l'ancien `feeling`, sinon `null`.
 */
export function parseEnergy(energy: unknown, feeling?: unknown): number | null {
  if (typeof energy === 'number' && Number.isInteger(energy) && energy >= 1 && energy <= 10) return energy;
  if (typeof feeling === 'string' && Object.hasOwn(LEGACY_FEELING_ENERGY, feeling)) return LEGACY_FEELING_ENERGY[feeling] ?? null;
  return null;
}

/** Ancien format : exercice d'échauffement du catalogue partagé (relu seulement). */
export interface WarmupItem { id: Id; name: string; detail: string }
/** Exercice de l'échauffement d'une séance : bloc (« Haut du corps »), dosage (« 2 × 12 »), note. */
export interface WarmupStep { id: Id; name: string; block: string; dosage: string; note: string }
/** Série de chauffe : jamais une performance, jamais classée PR. */
export interface WarmupSet { reps: number; weight: number | null }

/** Exercice d'un compte rendu du journal : énergie 1–10, remarque de séance (ressenti du jour), chauffe. */
interface LogExercise { exerciseId: Id; name: string; energy: number | null; note: string; warmupSets: WarmupSet[] }

export interface SessionLog {
  id: Id; date: IsoDate; sessionId: Id | null; sessionName: string; cycle: CycleId | null;
  mood: string;
  exercises: LogExercise[];
  warmupDone: { name: string; detail: string }[];
}

/**
 * Remarques de standardisation (réglages qui restent d'une séance à l'autre : « banc cran 3 »),
 * une par variante : `setups[exerciseId][variantKey]`, `variantKey` = id de la variante, sinon son nom.
 * La clé `ALL_VARIANTS` porte le réglage commun à toutes les variantes.
 */
export type Setups = Record<Id, Record<string, string>>;

/**
 * Clé du réglage commun à toutes les variantes d'un exercice, rangé avec ceux des variantes.
 * Pas un nom de variante plausible ; une ancienne version de l'appli l'ignore (elle lit par variante).
 */
export const ALL_VARIANTS = '*';

/**
 * Journal : comptes rendus de séance, notes de bloc (clé = début du bloc), échauffements, réglages,
 * remarques du coach par variante, nuits (clé = date du réveil) et siestes (clé = jour).
 */
export interface Journal {
  logs: SessionLog[];
  blockNotes: Record<IsoDate, string>;
  /**
   * `routines[sessionId]` : échauffement de chaque séance, dans l'ordre.
   * `catalog` / `bySession` : ancien format, relu seulement pour les séances sans `routines`.
   */
  warmups: { catalog: WarmupItem[]; bySession: Record<Id, Id[]>; routines: Record<Id, WarmupStep[]> };
  setups: Setups;
  /** Remarques du coach propres à une variante : `coachNotes[exerciseId][variantKey]` (la générale reste sur l'exercice). */
  coachNotes: Setups;
  sleep: Record<IsoDate, Night>;
  naps: Record<IsoDate, Nap[]>;
  /** Supersets par séance : paires d'exercices consécutifs (`supersets[sessionId]`). */
  supersets: Record<Id, SupersetPair[]>;
  /** Suivis facultatifs ; absent tant que l'athlète n'a rien choisi (`trackingOf`). */
  tracking?: Tracking | undefined;
}

/** Journal vide, toutes rubriques présentes. */
export const emptyJournal = (): Journal => ({
  logs: [], blockNotes: {}, warmups: { catalog: [], bySession: {}, routines: {} }, setups: {}, coachNotes: {}, sleep: {}, naps: {}, supersets: {},
});

/** Texte d'un exercice pour une variante (`''` si aucun) : réglage ou remarque du coach. */
export function setupFor(setups: Setups | null | undefined, exerciseId: Id, variantKey: string): string {
  return setups?.[exerciseId]?.[variantKey] ?? '';
}

/** Texte par variante ; vide ou blanc → supprimé (exercice sans texte → retiré). */
function withVariantText(map: Setups, exerciseId: Id, variantKey: string, text: string): Setups {
  const value = text.trim();
  const forExercise = Object.fromEntries(
    Object.entries(map[exerciseId] ?? {}).filter(([k]) => k !== variantKey),
  );
  if (value !== '') forExercise[variantKey] = value;
  const out = Object.fromEntries(Object.entries(map).filter(([k]) => k !== exerciseId));
  if (Object.keys(forExercise).length > 0) out[exerciseId] = forExercise;
  return out;
}

/** Enregistre le réglage d'une variante ; vide ou blanc → supprimé. */
export function setSetup(j: Journal, exerciseId: Id, variantKey: string, text: string): Journal {
  return { ...j, setups: withVariantText(j.setups, exerciseId, variantKey, text) };
}

/**
 * Enregistre en une fois le réglage commun et celui d'une variante ; vide ou blanc → supprimé.
 * Exercice à une seule variante : `variant: ''` vide l'ancien réglage de la variante, tout devient commun.
 */
export function setSetups(j: Journal, exerciseId: Id, general: string, variantKey: string, variant: string): Journal {
  const withGeneral = withVariantText(j.setups, exerciseId, ALL_VARIANTS, general);
  return { ...j, setups: withVariantText(withGeneral, exerciseId, variantKey, variant) };
}

/** Réglage complet d'une variante : le commun, puis le sien (`''` si aucun). */
export function setupText(setups: Setups | null | undefined, exerciseId: Id, variantKey: string): string {
  return coachBlock(setupFor(setups, exerciseId, ALL_VARIANTS), setupFor(setups, exerciseId, variantKey));
}

/** Enregistre la remarque du coach d'une variante ; vide ou blanc → supprimée. */
export function setVariantCoachNote(j: Journal, exerciseId: Id, variantKey: string, text: string): Journal {
  return { ...j, coachNotes: withVariantText(j.coachNotes, exerciseId, variantKey, text) };
}

/**
 * Texte commun puis celui de la variante, séparés d'un saut de ligne : bloc « Coach » de la séance,
 * réglage complet (`setupText`).
 */
export function coachBlock(general: string, variantNote: string): string {
  return [general.trim(), variantNote.trim()].filter((t) => t !== '').join('\n');
}

/** Remplace le compte rendu de même id ou l'ajoute ; triés par date croissante (ordre stable). */
export function upsertLog(j: Journal, log: SessionLog): Journal {
  const exists = j.logs.some((l) => l.id === log.id);
  const logs = exists ? j.logs.map((l) => (l.id === log.id ? log : l)) : [...j.logs, log];
  return { ...j, logs: logs.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)) };
}

/** Note du bloc commençant à `blockStart` ; vide ou blanche → supprimée. */
export function setBlockNote(j: Journal, blockStart: IsoDate, note: string): Journal {
  const blockNotes = Object.fromEntries(Object.entries(j.blockNotes).filter(([k]) => k !== blockStart));
  if (note.trim() !== '') blockNotes[blockStart] = note;
  return { ...j, blockNotes };
}

/** Séries de chauffe saisies → valides seulement (reps entier ≥ 1) ; poids absent ou invalide → `null`. */
export function toWarmupSets(rows: { reps: string; kg: string }[]): WarmupSet[] {
  const out: WarmupSet[] = [];
  for (const r of rows) {
    const reps = parseReps(r.reps);
    if (reps !== null && reps >= 1) out.push({ reps, weight: r.kg.trim() === '' ? null : parseWeight(r.kg) });
  }
  return out;
}

/**
 * Échauffement d'une séance, dans l'ordre. Séance encore à l'ancien format (catalogue partagé) :
 * ses éléments sont repris, le détail devient le dosage.
 */
export function warmupsForSession(j: Journal | null | undefined, sessionId: Id): WarmupStep[] {
  if (!j) return [];
  const own = j.warmups.routines[sessionId];
  if (own) return own;
  const byId = new Map(j.warmups.catalog.map((w) => [w.id, w]));
  return (j.warmups.bySession[sessionId] ?? []).flatMap((id) => {
    const w = byId.get(id);
    return w ? [{ id: w.id, name: w.name, block: '', dosage: w.detail, note: '' }] : [];
  });
}

/** Enregistre l'échauffement d'une séance (vide = aucun) ; l'ancien format de cette séance est retiré. */
export function setSessionWarmup(j: Journal, sessionId: Id, steps: WarmupStep[]): Journal {
  const clean = steps
    .map((s) => ({ ...s, name: s.name.trim(), block: s.block.trim(), dosage: s.dosage.trim(), note: s.note.trim() }))
    .filter((s) => s.name !== '');
  const bySession = Object.fromEntries(Object.entries(j.warmups.bySession).filter(([k]) => k !== sessionId));
  return { ...j, warmups: { ...j.warmups, bySession, routines: { ...j.warmups.routines, [sessionId]: clean } } };
}

/** Détail affiché d'un exercice d'échauffement : « dosage · note ». */
export const warmupDetail = (s: Pick<WarmupStep, 'dosage' | 'note'>): string =>
  [s.dosage.trim(), s.note.trim()].filter((t) => t !== '').join(' · ');

/** Noms et blocs déjà utilisés dans les échauffements (saisie rapide), triés. */
export function warmupSuggestions(j: Journal | null | undefined): { names: string[]; blocks: string[] } {
  const steps = Object.values(j?.warmups.routines ?? {}).flat();
  const names = new Set([...steps.map((s) => s.name), ...(j?.warmups.catalog ?? []).map((w) => w.name)]);
  const blocks = new Set(steps.map((s) => s.block).filter((b) => b !== ''));
  const sort = (x: Set<string>) => [...x].sort((a, b) => a.localeCompare(b, 'fr'));
  return { names: sort(names), blocks: sort(blocks) };
}

/** Compte rendu du journal tiré d'une séance terminée (exercices avec séries validées, chauffe valide, énergie ou remarque). */
export function logFromWorkout(state: WorkoutState, id: Id): SessionLog {
  return {
    id, date: state.date, sessionId: state.sessionId, sessionName: state.sessionName, cycle: state.cycle,
    mood: state.mood,
    exercises: state.exercises
      .filter((e) => e.energy !== null || e.note.trim() !== '' || e.series.some((s) => s.validated) || toWarmupSets(e.warmupSets).length > 0)
      .map((e) => ({ exerciseId: e.exerciseId, name: e.name, energy: e.energy, note: e.note.trim(), warmupSets: toWarmupSets(e.warmupSets) })),
    warmupDone: state.warmup.filter((w) => w.done).map((w) => ({ name: w.name, detail: w.detail })),
  };
}

/** Compte rendu du journal reconstruit depuis le compte rendu local (journal sans cet id). */
export function logFromReport(report: Report, id: Id): SessionLog {
  return {
    id, date: report.date, sessionId: null, sessionName: report.title, cycle: report.cycle,
    mood: report.mood,
    exercises: report.exercises.map((e) => ({ exerciseId: e.exerciseId, name: e.name, energy: e.energy, note: e.note, warmupSets: e.warmupSets })),
    warmupDone: report.warmup,
  };
}

/** Reporte les modifications du compte rendu (état général, énergie, remarques de séance) ; échauffements intacts. */
export function applyReportEdits(log: SessionLog, report: Report): SessionLog {
  const sameLength = log.exercises.length === report.exercises.length;
  const rank = (list: SessionLog['exercises'], i: number): number =>
    list.slice(0, i).filter((x) => x.exerciseId === list[i]?.exerciseId).length;
  return {
    ...log,
    mood: report.mood,
    exercises: log.exercises.map((e, i) => {
      // Même nombre d'exercices : appariés par position (comptes rendus anciens sans exerciseId) ;
      // sinon par exerciseId et rang d'occurrence.
      const r = sameLength
        ? report.exercises[i]
        : report.exercises.filter((x) => x.exerciseId === e.exerciseId)[rank(log.exercises, i)];
      return r ? { ...e, energy: r.energy, note: r.note } : e;
    }),
  };
}

/** Enregistre les supersets d'une séance (liste vide = aucun, l'entrée est retirée). */
export function setSessionSupersets(j: Journal, sessionId: Id, pairs: SupersetPair[]): Journal {
  const supersets = Object.fromEntries(Object.entries(j.supersets).filter(([k]) => k !== sessionId));
  if (pairs.length > 0) supersets[sessionId] = pairs;
  return { ...j, supersets };
}

/** Supersets d'une séance (paires d'exercices consécutifs), `[]` si aucun. */
export function supersetsForSession(j: Journal | null | undefined, sessionId: Id): SupersetPair[] {
  return j?.supersets[sessionId] ?? [];
}
