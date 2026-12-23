import { describe, expect, it } from 'vitest';
import { exerciseHistory, lastTime } from '@/domain/logbook';
import type { Performance, Variant } from '@/domain/model';
import { MANUAL_SESSION } from '@/domain/sessions';

const tng: Variant = { id: 'v1', exerciseId: 'bench', name: 'Touch and Go', isDefault: true };
let seq = 0;
const perf = (date: string, serieNumber: number, reps: number, over: Partial<Performance> = {}): Performance => ({
  id: `p${String(++seq)}`, exerciseId: 'bench', exerciseName: 'Bench', sessionName: 'Haut', reps, weight: 80, rpe: null,
  variantId: 'v1', variantName: 'Touch and Go', serieNumber, performanceDate: date, createdAt: `${date}T10:00:00Z`, ...over,
});

const perfs = [
  perf('2026-12-01', 2, 7),
  perf('2026-12-01', 1, 8),
  perf('2026-11-20', 1, 6),
  perf('2026-12-01', 1, 3, { variantId: 'v2', variantName: 'Pause' }),
  perf('2026-12-05', 1, 12, { sessionName: MANUAL_SESSION }),
  perf('2026-12-08', 1, 9),
];

describe('exerciseHistory', () => {
  it('regroupe par séance, récentes d’abord, séries dans l’ordre, une seule variante', () => {
    expect(exerciseHistory(perfs, 'bench', tng).map((e) => [e.date, e.series.map((s) => s.reps)])).toEqual([
      ['2026-12-08', [9]], ['2026-12-05', [12]], ['2026-12-01', [8, 7]], ['2026-11-20', [6]],
    ]);
  });
});

describe('lastTime', () => {
  it('dernière vraie séance avant celle en cours', () => {
    const last = lastTime(perfs, 'bench', tng, { date: '2026-12-08', sessionName: 'Haut' });
    expect(last?.series.map((s) => s.reps)).toEqual([8, 7]);
  });
  it('rien la première fois, ni pour une séance saisie avant toutes les autres', () => {
    expect(lastTime(perfs, 'squat', tng, { date: '2026-12-08', sessionName: 'Haut' })).toBeNull();
    expect(lastTime(perfs, 'bench', tng, { date: '2026-11-01', sessionName: 'Haut' })).toBeNull();
  });
});
