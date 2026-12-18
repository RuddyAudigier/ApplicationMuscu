import { currentBlock } from './cycles';
import { parseDateToIso } from './dates';
import type { Journal } from './journal';
import type { CycleId, CycleState, IsoDate, Performance, Session, WeekPlan } from './model';
import { addDays, mondayOf, weekOccurrences } from './planning';
import { latestPrs, type RecentPr } from './records';

/** Bloc de cycle : `end` inclus. */
export interface BlockRange { cycle: CycleId; start: IsoDate; end: IsoDate }

/** Moyenne arrondie au dixième. */
const mean = (values: number[]): number => Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;

const other = (c: CycleId): CycleId => (c === 'A' ? 'B' : 'A');

/**
 * Bloc en cours puis blocs précédents, `count` au total. Les blocs passés sont reconstitués en
 * reculant de la durée générale en alternant le cycle : l'historique des reports n'est pas stocké (approximation).
 */
export function recentBlocks(state: CycleState, today: IsoDate, count = 6): BlockRange[] {
  const cur = currentBlock(state, today);
  const out: BlockRange[] = [{ cycle: cur.current, start: cur.startedOn, end: addDays(cur.startedOn, cur.lengthDays + cur.extraDays - 1) }];
  let cycle = cur.current;
  let start = cur.startedOn;
  while (out.length < count) {
    cycle = other(cycle);
    start = addDays(start, -cur.lengthDays);
    out.push({ cycle, start, end: addDays(start, cur.lengthDays - 1) });
  }
  return out;
}

export interface BlockReview {
  sessionsDone: number; sessionsPlanned: number;
  /** Sautées volontairement (`skipped`) ; les séances oubliées sont comptées à part (`missed`). */
  sessionsSkipped: number; sessionsMissed: number;
  /** PR du bloc, prises de données comprises. */
  prs: RecentPr[]; exercisesWithoutPr: string[];
  /** Énergie moyenne (1–10) par exercice, sur les séances où elle est notée. */
  energies: { exercise: string; average: number; count: number }[];
  /** Énergie moyenne du bloc (toutes notes confondues), `null` si aucune. */
  blockEnergy: number | null;
  /** Remarques de séance (ressentis), datées, par exercice. */
  notes: { exercise: string; items: { date: IsoDate; sessionName: string; note: string }[] }[];
  moods: { date: IsoDate; sessionName: string; mood: string }[];
}

/** Bilan d'un bloc : séances prévues, faites et manquées, PR et chiffres, comparés au bloc précédent du même cycle. */
export function blockReview(input: {
  block: BlockRange; today: IsoDate; plan: WeekPlan | null; sessions: Session[];
  cycleState: CycleState; perfs: Performance[]; journal: Journal;
}): BlockReview {
  const { block, today, plan, sessions, cycleState, perfs, journal } = input;
  const inBlock = (d: IsoDate): boolean => d >= block.start && d <= block.end;

  const dated = perfs
    .filter((p) => !p.isBaseline)
    .map((p) => ({ p, date: parseDateToIso(p.performanceDate) }))
    .filter((x): x is { p: Performance; date: IsoDate } => x.date !== null && inBlock(x.date) && x.date <= today);

  // Séances prévues : occurrences des semaines qui chevauchent le bloc, rognées à ses bornes.
  let planned = 0;
  let done = 0;
  let skipped = 0;
  let missed = 0;
  if (plan) {
    for (let monday = mondayOf(block.start); monday <= block.end; monday = addDays(monday, 7)) {
      // Semaine à venir : prévues seulement (rien n'est fait ni manqué).
      const sunday = addDays(monday, 6);
      const ref = today < monday ? monday : today < sunday ? today : sunday;
      const weekOver = today > sunday;
      for (const o of weekOccurrences(plan, sessions, cycleState, perfs, ref)) {
        if (!inBlock(o.date)) continue;
        planned += 1;
        if (o.status === 'done') done += 1;
        else if (o.status === 'skipped') skipped += 1;
        // Semaine passée : évaluée au dimanche, où « aujourd'hui » vaut encore ; non fait = manqué.
        else if (o.status === 'missed' || (weekOver && o.status === 'today')) missed += 1;
      }
    }
  }
  if (planned === 0) {
    // Pas de planning : séances faites = couples (jour, séance) distincts.
    done = new Set(dated.map((x) => `${x.date}|${x.p.sessionName}`)).size;
    planned = done;
  }

  const prs = latestPrs(perfs, Infinity, { dataCapture: true }).filter((pr) => inBlock(pr.date) && pr.date <= today);
  const prNames = new Set(prs.map((pr) => pr.exerciseName));
  const exercisesWithoutPr = [...new Set(dated.map((x) => x.p.exerciseName))]
    .filter((n) => !prNames.has(n))
    .sort((a, b) => a.localeCompare(b, 'fr'));

  const logs = journal.logs.filter((l) => inBlock(l.date));
  const energyByExercise = new Map<string, number[]>();
  const notesByExercise = new Map<string, BlockReview['notes'][number]['items']>();
  for (const l of logs) {
    for (const e of l.exercises) {
      if (e.energy !== null) energyByExercise.set(e.name, [...(energyByExercise.get(e.name) ?? []), e.energy]);
      const note = e.note.trim();
      if (note !== '') {
        notesByExercise.set(e.name, [...(notesByExercise.get(e.name) ?? []), { date: l.date, sessionName: l.sessionName, note }]);
      }
    }
  }
  const byName = (a: { exercise: string }, b: { exercise: string }): number => a.exercise.localeCompare(b.exercise, 'fr');
  const energies = [...energyByExercise]
    .map(([exercise, values]) => ({ exercise, average: mean(values), count: values.length }))
    .sort(byName);
  const allEnergies = [...energyByExercise.values()].flat();
  const blockEnergy = allEnergies.length > 0 ? mean(allEnergies) : null;
  const notes = [...notesByExercise].map(([exercise, items]) => ({ exercise, items })).sort(byName);
  const moods = logs
    .filter((l) => l.mood.trim() !== '')
    .map((l) => ({ date: l.date, sessionName: l.sessionName, mood: l.mood.trim() }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return {
    sessionsDone: done, sessionsPlanned: planned, sessionsSkipped: skipped, sessionsMissed: missed,
    prs, exercisesWithoutPr, energies, blockEnergy, notes, moods,
  };
}

/** Valeur du bloc affiché face à celle du bloc précédent du même cycle. */
export interface Compared<T> { now: T; before: T }

export interface BlockComparison {
  /** Bloc précédent du même cycle (A face à A, B face à B). */
  previous: BlockRange;
  sessionsDone: Compared<number>;
  prs: Compared<number>;
  blockEnergy: Compared<number | null>;
  /** Énergie moyenne des exercices notés dans les deux blocs. */
  energies: ({ exercise: string } & Compared<number>)[];
  /** Exercices faits dans les deux blocs sans aucun PR : à voir avec le coach. */
  stalled: string[];
}

/**
 * Compare un bilan à celui du bloc précédent du même cycle. Comparer A à B n'a pas de sens
 * (mouvements différents). `null` si le bloc précédent n'a ni séance ni PR (rien à comparer).
 */
export function compareBlocks(previous: BlockRange, now: BlockReview, before: BlockReview): BlockComparison | null {
  if (before.sessionsDone === 0 && before.prs.length === 0) return null;
  const beforeEnergy = new Map(before.energies.map((e) => [e.exercise, e.average]));
  const energies = now.energies.flatMap((e) => {
    const b = beforeEnergy.get(e.exercise);
    return b === undefined ? [] : [{ exercise: e.exercise, now: e.average, before: b }];
  });
  const stalledBefore = new Set(before.exercisesWithoutPr);
  return {
    previous,
    sessionsDone: { now: now.sessionsDone, before: before.sessionsDone },
    prs: { now: now.prs.length, before: before.prs.length },
    blockEnergy: { now: now.blockEnergy, before: before.blockEnergy },
    energies,
    stalled: now.exercisesWithoutPr.filter((n) => stalledBefore.has(n)),
  };
}
