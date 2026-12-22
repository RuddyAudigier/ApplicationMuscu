import { describe, expect, it } from 'vitest';
import { emptyJournal } from '@/domain/journal';
import { captureDays, type NutritionCapture } from '@/domain/nutrition';
import { setTracking, trackingOf } from '@/domain/tracking';
import { parseJournal } from '@/data/shared/journal';

const capture = (id: string, day: string, hour: string): NutritionCapture =>
  ({ id, day, createdAt: `${day}T${hour}:00:00.000Z`, url: null });

describe('nutrition', () => {
  it('captureDays : tous les jours, du plus récent au plus ancien, captures dans l’ordre d’ajout', () => {
    const days = captureDays([capture('b', '2026-12-21', '12'), capture('a', '2026-12-21', '08'), capture('c', '2026-12-19', '20')], '2026-12-19', '2026-12-21');
    expect(days.map((d) => [d.day, d.captures.map((c) => c.id)])).toEqual([
      ['2026-12-21', ['a', 'b']], ['2026-12-20', []], ['2026-12-19', ['c']],
    ]);
  });

  it('suivis : tout actif sans choix, le choix survit à l’enregistrement', () => {
    expect(trackingOf(null)).toEqual({ sleep: true, nutrition: true });
    const saved: unknown = JSON.parse(JSON.stringify(setTracking(emptyJournal(), { sleep: false })));
    expect(trackingOf(parseJournal(saved))).toEqual({ sleep: false, nutrition: true });
  });
});
