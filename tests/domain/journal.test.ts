import { describe, expect, it } from 'vitest';
import { parseJournal } from '@/data/shared/journal';
import { blockReview } from '@/domain/blockReview';
import {
  emptyJournal,
  energyLevel,
  parseEnergy,
  setSetup,
  setupFor,
  type Journal,
  type SessionLog,
} from '@/domain/journal';
import type { CycleState, Performance } from '@/domain/model';
import { startWorkout, workoutReducer } from '@/domain/workout';

describe('énergie', () => {
  it('relit une énergie valide, convertit les anciens états, ignore le reste', () => {
    expect(parseEnergy(8)).toBe(8);
    expect(parseEnergy(0)).toBeNull();
    expect(parseEnergy(11)).toBeNull();
    expect(parseEnergy(7.5)).toBeNull();
    expect(parseEnergy(undefined, 'mou')).toBe(2);
    expect(parseEnergy(undefined, 'fatigue')).toBe(3);
    expect(parseEnergy(undefined, 'motive')).toBe(7);
    expect(parseEnergy(undefined, 'energique')).toBe(9);
    expect(parseEnergy(undefined, 'toString')).toBeNull();
    expect(parseEnergy(4, 'energique')).toBe(4);
  });

  it('paliers : 1–3 alerte, 4–7 neutre, 8–10 haut', () => {
    expect([1, 3, 4, 7, 8, 10].map(energyLevel)).toEqual(['low', 'low', 'mid', 'mid', 'high', 'high']);
  });
});

describe('réglages par variante', () => {
  it('un réglage par variante, vide = supprimé', () => {
    let j = setSetup(emptyJournal(), 'bench', 'v1', '  banc cran 3 ');
    j = setSetup(j, 'bench', 'v2', 'poulie à 9');
    expect(setupFor(j.setups, 'bench', 'v1')).toBe('banc cran 3');
    expect(setupFor(j.setups, 'bench', 'v2')).toBe('poulie à 9');
    expect(setupFor(j.setups, 'squat', 'v1')).toBe('');
    j = setSetup(setSetup(j, 'bench', 'v1', ''), 'bench', 'v2', ' ');
    expect(j.setups).toEqual({});
  });
});

describe('journal stocké', () => {
  it('relit les anciens comptes rendus : forme ignorée, état converti, remarque par défaut', () => {
    const j = parseJournal({
      logs: [{
        id: 'l1', date: '2026-11-20', sessionId: null, sessionName: 'Haut', cycle: 'A', form: 'fatigue', mood: '',
        exercises: [{ exerciseId: 'e1', name: 'Squat', feeling: 'motive', warmupSets: [] }],
        warmupDone: [],
      }],
      blockNotes: {},
      warmups: { catalog: [], bySession: {} },
      setups: { e1: { v1: 'rack à 8' } },
    });
    expect(j?.logs[0]).not.toHaveProperty('form');
    expect(j?.logs[0]?.exercises[0]).toEqual({ exerciseId: 'e1', name: 'Squat', energy: 7, note: '', warmupSets: [] });
    expect(j?.setups).toEqual({ e1: { v1: 'rack à 8' } });
    expect(parseJournal({ logs: [] })?.setups).toEqual({});
  });
});

describe('séance', () => {
  const session = { id: 's1', name: 'Haut', createdAt: '', cycle: 'A' as const, exercises: [{ exerciseId: 'e1', name: 'Squat', series: 3 }] };

  it('démarre avec le nombre de séries du programme ; énergie et remarque modifiables', () => {
    let w = startWorkout(session, [], new Date(2026, 10, 20));
    expect(w.exercises[0]?.series).toHaveLength(3);
    expect(w).not.toHaveProperty('form');
    w = workoutReducer(w, { type: 'setEnergy', ex: 0, energy: 9 });
    w = workoutReducer(w, { type: 'setNote', ex: 0, note: 'tension biceps' });
    expect(w.exercises[0]).toMatchObject({ energy: 9, note: 'tension biceps' });
  });
});

describe('bilan du bloc', () => {
  const log = (date: string, exercises: SessionLog['exercises']): SessionLog => ({
    id: date, date, sessionId: null, sessionName: 'Haut', cycle: 'A', mood: '', exercises, warmupDone: [],
  });
  const ex = (name: string, energy: number | null, note = ''): SessionLog['exercises'][number] =>
    ({ exerciseId: name, name, energy, note, warmupSets: [] });
  const journal: Journal = {
    ...emptyJournal(),
    logs: [
      log('2026-11-02', [ex('Squat', 8, 'genou ok'), ex('Curl', 3)]),
      log('2026-11-05', [ex('Squat', 7), ex('Curl', null, 'tension biceps')]),
      log('2026-10-01', [ex('Squat', 1)]),
    ],
  };
  const cycleState: CycleState = { current: 'A', startedOn: '2026-11-02', lengthDays: 14, extraDays: 0 };
  const perf = (reps: number, weight: number, date: string, id: string): Performance => ({
    id, exerciseId: 'e1', exerciseName: 'Squat', sessionName: 'Haut', reps, weight, rpe: 9, variantId: null,
    variantName: 'Classique', serieNumber: 1, performanceDate: date, createdAt: `${date}T10:00:00Z`,
  });

  it('énergie moyenne par exercice et du bloc, ressentis datés, prises de données comptées', () => {
    const r = blockReview({
      block: { cycle: 'A', start: '2026-11-02', end: '2026-11-15' }, today: '2026-11-10', plan: null, sessions: [],
      cycleState, perfs: [perf(5, 100, '2026-11-02', 'p1'), perf(5, 105, '2026-11-05', 'p2')], journal,
    });
    expect(r.energies).toEqual([
      { exercise: 'Curl', average: 3, count: 1 },
      { exercise: 'Squat', average: 7.5, count: 2 },
    ]);
    expect(r.blockEnergy).toBe(6);
    expect(r.notes).toEqual([
      { exercise: 'Curl', items: [{ date: '2026-11-05', sessionName: 'Haut', note: 'tension biceps' }] },
      { exercise: 'Squat', items: [{ date: '2026-11-02', sessionName: 'Haut', note: 'genou ok' }] },
    ]);
    expect(r.prs.map((p) => p.kind)).toEqual(['charge', 'donnees']);
  });
});
