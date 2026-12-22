import { describe, expect, it } from 'vitest';
import { recentBlocks } from '@/domain/blockReview';
import { dueCheckinWeek } from '@/domain/checkin';
import { canSetCycleLength, cycleStatus, planCycleOn, setCycleLength } from '@/domain/cycles';
import { addDays, daysBetween, fullDate, mondayOf } from '@/domain/dates';
import { emptyJournal } from '@/domain/journal';
import type { CycleState, Performance, Session, WeekPlan } from '@/domain/model';
import { emptyWeekPlan, moveOccurrence, skipOccurrence, weekOccurrences } from '@/domain/planning';
import { planReminders } from '@/domain/reminders';
import { doneSessions } from '@/domain/sessions';
import { setNight, sleepPeriods } from '@/domain/sleep';

const state = (over: Partial<CycleState>): CycleState => ({ current: 'A', startedOn: '2026-12-08', lengthDays: 14, extraDays: 0, ...over });
const session = (id: string, name: string, cycle: 'A' | 'B'): Session => ({
  id, name, cycle, createdAt: '2026-01-01T00:00:00Z', exercises: [{ exerciseId: 'e1', name: 'Squat', series: 1 }],
});
const perf = (sessionName: string, performanceDate: string): Performance => ({
  id: `${sessionName}${performanceDate}`, exerciseId: 'e1', exerciseName: 'Squat', sessionName, reps: 5, weight: 100, rpe: 8,
  variantId: null, variantName: 'Classique', serieNumber: 1, performanceDate, createdAt: null,
});

describe('calendrier', () => {
  it('décalages, lundi et date en toutes lettres, changement d’heure compris', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(mondayOf('2026-12-20')).toBe('2026-12-14');
    expect(fullDate('2026-12-01')).toBe('Mardi 1 décembre 2026');
  });
});

describe('cycle démarré en milieu de semaine', () => {
  it('le bilan du bloc finit la veille de la bascule', () => {
    expect(recentBlocks(state({}), '2026-12-15', 1)[0]?.end).toBe('2026-12-20');
    expect(recentBlocks(state({ startedOn: '2026-12-11' }), '2026-12-15', 1)[0]?.end).toBe('2026-12-27');
  });

  it('une durée qui terminerait déjà le bloc est refusée', () => {
    const s = state({ startedOn: '2026-12-10' });
    expect(canSetCycleLength(s, '2026-12-15', 7)).toBe(false);
    expect(canSetCycleLength(s, '2026-12-15', 14)).toBe(true);
    expect(cycleStatus(setCycleLength(s, '2026-12-15', 14), '2026-12-15').current).toBe('A');
  });

  it('toute la semaine du démarrage porte la lettre du nouveau cycle', () => {
    const s = state({ startedOn: '2026-12-23' });
    expect(planCycleOn(s, '2026-12-21')).toBe('A');
    expect(planCycleOn(s, '2026-12-20')).toBe('B');
    expect(sleepPeriods(s, '2026-12-24', 1)[0]?.cycle).toBe('A');
  });
});

describe('séances de la semaine', () => {
  const sessions = [session('a', 'Haut', 'A'), session('b', 'Bas', 'A')];
  const cycle = state({ startedOn: '2026-12-14' });
  const plan: WeekPlan = { ...emptyWeekPlan(), days: { ...emptyWeekPlan().days, A: ['a', null, 'b', null, 'a', null, null] } };
  const statuses = (p: WeekPlan, perfs: Performance[] = []) => weekOccurrences(p, sessions, cycle, perfs, '2026-12-17').map((o) => `${o.date} ${o.status}`);

  it('faite, manquée, à venir ; décalée ; sautée', () => {
    expect(statuses(plan, [perf('Haut', '2026-12-14')])).toEqual(['2026-12-14 done', '2026-12-16 missed', '2026-12-18 upcoming']);
    expect(statuses(moveOccurrence(plan, '2026-12-17', 2, '2026-12-19'))).toContain('2026-12-19 upcoming');
    expect(statuses(skipOccurrence(plan, '2026-12-17', 2))).toContain('2026-12-16 skipped');
  });

  it('rappels : heure passée écartée, veille de bascule, singulier', () => {
    const at = (today: string, nowMinutes: number) =>
      planReminders({ plan, sessions, cycleState: cycle, perfs: [], today, nowMinutes, timeMinutes: 1080, days: 14 });
    expect(at('2026-12-18', 1000)[0]).toMatchObject({ date: '2026-12-18', kind: 'session' });
    expect(at('2026-12-18', 1000)[0]?.largeBody).toContain('1 série prévue');
    expect(at('2026-12-18', 1100)[0]?.date).toBe('2026-12-21');
    expect(at('2026-12-18', 1000).find((r) => r.kind === 'switch')?.date).toBe('2026-12-27');
  });
});

it('records saisis à la main ou importés : pas des séances', () => {
  const perfs = [perf('Ajout manuel', '2026-12-14'), perf('Import CSV', '2026-12-14'), perf('Haut', '2026-12-14')];
  expect(doneSessions(perfs).map((s) => s.sessionName)).toEqual(['Haut']);
});

it('bilan de la semaine : dû du vendredi au mardi', () => {
  const due = ['2026-12-18', '2026-12-20', '2026-12-22', '2026-12-23', '2026-12-24'].map((d) => dueCheckinWeek(d, []));
  expect(due).toEqual(['2026-12-14', '2026-12-14', '2026-12-14', null, null]);
});

it('setNight ne modifie pas le journal reçu', () => {
  const j = emptyJournal();
  expect(setNight(j, '2026-12-20', { bed: '23:00', wake: '07:00' }, '2026-12-20').sleep).toHaveProperty('2026-12-20');
  expect(j.sleep).toEqual({});
});
