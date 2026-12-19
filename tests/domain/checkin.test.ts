import { describe, expect, it } from 'vitest';
import { checkinWeek, dueCheckinWeek, emptyAnswers, missingAnswers, type WeeklyCheckin } from '@/domain/checkin';

const sent = (week: string): WeeklyCheckin => ({ ...emptyAnswers(), week, submittedAt: `${week}T20:00:00Z` });

describe('bilan de la semaine', () => {
  it('vise la semaine en cours dès le vendredi, la précédente avant', () => {
    expect(checkinWeek('2026-12-18')).toBe('2026-12-14'); // vendredi
    expect(checkinWeek('2026-12-20')).toBe('2026-12-14'); // dimanche
    expect(checkinWeek('2026-12-21')).toBe('2026-12-14'); // lundi : en retard
    expect(checkinWeek('2026-12-17')).toBe('2026-12-07'); // jeudi
  });

  it('ne réclame rien le mercredi et le jeudi, ni une semaine déjà envoyée', () => {
    expect(dueCheckinWeek('2026-12-16', [])).toBeNull();
    expect(dueCheckinWeek('2026-12-19', [])).toBe('2026-12-14');
    expect(dueCheckinWeek('2026-12-19', [sent('2026-12-14')])).toBeNull();
  });

  it('liste les réponses obligatoires manquantes', () => {
    expect(missingAnswers(emptyAnswers())).toHaveLength(7);
    expect(missingAnswers({
      ...emptyAnswers(), score: 7, nutrition: true, needs: ['Plus de repos'], goals: 'x', helps: 'x', adjust: 'x', improve: 'x',
    })).toEqual([]);
  });
});
