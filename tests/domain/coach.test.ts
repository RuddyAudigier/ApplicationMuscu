import { describe, expect, it } from 'vitest';
import { sessionKey } from '@/domain/sessions';
import { isInviteAlive, sessionsToReview } from '@/domain/coach';
import type { Performance } from '@/domain/model';

let n = 0;
const perf = (over: Partial<Performance>): Performance => ({
  id: `p${String((n += 1))}`, exerciseId: 'e1', exerciseName: 'Squat', sessionName: 'A1',
  reps: 5, weight: 100, rpe: 9, variantId: null, variantName: '', serieNumber: 1,
  performanceDate: '2026-12-10', createdAt: null, ...over,
});

const DAY = 86_400_000;
const NOW = new Date('2026-12-18T12:00:00Z');
const ago = (days: number): string => new Date(NOW.getTime() - days * DAY).toISOString();

describe('isInviteAlive', () => {
  it('vit 14 jours, seulement en attente', () => {
    expect(isInviteAlive({ status: 'pending', createdAt: ago(13.9) }, NOW)).toBe(true);
    expect(isInviteAlive({ status: 'pending', createdAt: ago(14) }, NOW)).toBe(false);
    expect(isInviteAlive({ status: 'active', createdAt: ago(1) }, NOW)).toBe(false);
    expect(isInviteAlive({ status: 'pending', createdAt: 'pas une date' }, NOW)).toBe(false);
  });
});

describe('sessionsToReview', () => {
  const today = '2026-12-18';
  const perfs = [
    perf({ performanceDate: '2026-12-17', sessionName: 'B' }),
    perf({ performanceDate: '2026-12-17', sessionName: 'B', serieNumber: 2 }),
    perf({ performanceDate: '2026-12-10', sessionName: 'A' }),
    perf({ performanceDate: '2026-12-12', sessionName: 'A' }),
    perf({ performanceDate: '2026-12-04', sessionName: 'A' }), // hors fenêtre (14 j)
    perf({ performanceDate: '2026-12-15', sessionName: 'PR', isBaseline: true }),
  ];

  it('séances de la fenêtre non vues, les plus anciennes d’abord, PR manuels exclus', () => {
    const seen = new Set([sessionKey('2026-12-12', 'A')]);
    const out = sessionsToReview(perfs, seen, today);
    expect(out.map((s) => s.key)).toEqual(['2026-12-10|A', '2026-12-17|B']);
    expect(out[1]?.series).toBe(2);
  });

  it('respecte la fenêtre demandée', () => {
    expect(sessionsToReview(perfs, new Set(), today, 2).map((s) => s.key)).toEqual(['2026-12-17|B']);
  });
});
