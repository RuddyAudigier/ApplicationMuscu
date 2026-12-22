import type { AthleteSummary } from '@/domain/coach';
import { compareAthletes, type AthleteEntry } from '@/features/coach/athletePriority';

const entry = (over: { waiting?: string; missed?: number; checkins?: number }): AthleteEntry => ({
  summary: {
    toReview: over.waiting ? [{ date: over.waiting }] : [],
    missed: Array.from({ length: over.missed ?? 0 }, () => ({})),
  } as unknown as AthleteSummary,
  newCheckins: over.checkins ?? 0,
});

describe('coach dashboard order', () => {
  it('longest waiting first, then unread check-ins, then missed sessions, unknown last', () => {
    const list: Record<string, AthleteEntry | undefined> = {
      loading: undefined,
      calm: entry({}),
      missed: entry({ missed: 2 }),
      checkin: entry({ checkins: 1 }),
      recent: entry({ waiting: '2026-12-20' }),
      oldest: entry({ waiting: '2026-12-10' }),
    };
    expect(Object.keys(list).sort((a, b) => compareAthletes(list[a], list[b])))
      .toEqual(['oldest', 'recent', 'checkin', 'missed', 'calm', 'loading']);
  });
});
