import { describe, expect, it } from 'vitest';
import { parseJournal } from '@/data/shared/journal';
import { coachBlock, emptyJournal, setVariantCoachNote, setupFor } from '@/domain/journal';
import type { CycleState } from '@/domain/model';
import {
  defaultNight,
  deleteNap,
  deleteNight,
  formatSleepDuration,
  freshSleepPeriod,
  missingNights,
  napError,
  nightBars,
  nightError,
  nightMinutes,
  setNap,
  setNight,
  sleepPeriods,
  sleepStats,
  sleepSummaryText,
} from '@/domain/sleep';

const TODAY = '2026-12-02';

describe('durées', () => {
  it('coucher avant minuit = la veille, après minuit = même jour', () => {
    expect(nightMinutes({ bed: '23:30', wake: '07:00' })).toBe(450);
    expect(nightMinutes({ bed: '00:40', wake: '07:30' })).toBe(410);
    expect(nightMinutes({ bed: 'x', wake: '07:30' })).toBeNull();
    expect(formatSleepDuration(450)).toBe('7 h 30');
    expect(formatSleepDuration(420)).toBe('7 h');
    expect(formatSleepDuration(35)).toBe('35 min');
  });

  it('messages exacts pour une nuit ou une sieste invalide', () => {
    expect(nightError({ bed: '23:00', wake: '07:00' })).toBeNull();
    expect(nightError({ bed: '07:00', wake: '07:30' })).toBe('Vérifie les heures : nuit de 30 min.');
    expect(nightError({ bed: '', wake: '07:30' })).toBe('Saisis l’heure de coucher et l’heure de lever.');
    expect(napError({ start: '13:30', end: '14:05' })).toBeNull();
    expect(napError({ start: '14:00', end: '13:00' })).toBe('La fin de la sieste doit être après le début.');
    expect(napError({ start: '12:00', end: '17:00' })).toBe('Vérifie les heures : sieste de 5 h.');
  });
});

describe('journal : nuits et siestes', () => {
  it('enregistre, déplace, supprime ; nettoie au-delà de 2 ans', () => {
    let j = setNight(emptyJournal(), '2024-11-01', { bed: '23:00', wake: '07:00' }, '2024-11-01');
    j = setNight(j, '2026-12-01', { bed: '23:00', wake: '07:00' }, TODAY);
    expect(Object.keys(j.sleep)).toEqual(['2026-12-01']);
    j = setNight(j, '2026-11-30', { bed: '22:45', wake: '06:30' }, TODAY, '2026-12-01');
    expect(j.sleep).toEqual({ '2026-11-30': { bed: '22:45', wake: '06:30' } });
    expect(deleteNight(j, '2026-11-30').sleep).toEqual({});
  });

  it('siestes triées par début, modifiables et supprimables', () => {
    let j = setNap(emptyJournal(), '2026-12-01', { start: '15:00', end: '15:20' }, TODAY);
    j = setNap(j, '2026-12-01', { start: '13:00', end: '13:30' }, TODAY);
    expect(j.naps['2026-12-01']?.map((n) => n.start)).toEqual(['13:00', '15:00']);
    j = setNap(j, '2026-12-02', { start: '14:00', end: '14:30' }, TODAY, { date: '2026-12-01', index: 0 });
    expect(j.naps).toEqual({ '2026-12-01': [{ start: '15:00', end: '15:20' }], '2026-12-02': [{ start: '14:00', end: '14:30' }] });
    j = deleteNap(j, '2026-12-01', 0);
    expect(Object.keys(j.naps)).toEqual(['2026-12-02']);
  });

  it('relit nuits, siestes et remarques du coach ; données invalides ignorées', () => {
    const j = parseJournal({
      logs: [],
      sleep: { '2026-12-01': { bed: '23:00', wake: '07:00' }, '2026-12-02': { bed: 3 }, nope: {} },
      naps: { '2026-12-01': [{ start: '13:00', end: '13:30' }, 'x'] },
      coachNotes: { e1: { v1: 'coudes serrés' } },
    });
    expect(j?.sleep).toEqual({ '2026-12-01': { bed: '23:00', wake: '07:00' } });
    expect(j?.naps).toEqual({ '2026-12-01': [{ start: '13:00', end: '13:30' }] });
    expect(j?.coachNotes).toEqual({ e1: { v1: 'coudes serrés' } });
    expect(parseJournal({ logs: [] })).toMatchObject({ sleep: {}, naps: {}, coachNotes: {} });
  });
});

describe('remarques du coach', () => {
  it('une par variante, fusionnées avec la générale en un seul bloc', () => {
    let j = setVariantCoachNote(emptyJournal(), 'bench', 'v1', ' pause marquée ');
    expect(setupFor(j.coachNotes, 'bench', 'v1')).toBe('pause marquée');
    expect(coachBlock('Coudes serrés.', 'pause marquée')).toBe('Coudes serrés.\npause marquée');
    expect(coachBlock(' ', 'pause marquée')).toBe('pause marquée');
    expect(coachBlock('Coudes serrés.', '')).toBe('Coudes serrés.');
    j = setVariantCoachNote(j, 'bench', 'v1', '');
    expect(j.coachNotes).toEqual({});
  });
});

describe('saisie', () => {
  it('nuits oubliées : 7 derniers jours, seulement après la première nuit', () => {
    expect(missingNights({}, TODAY)).toEqual([]);
    const sleep = { '2026-11-29': { bed: '23:00', wake: '07:00' }, '2026-12-01': { bed: '23:00', wake: '07:00' } };
    expect(missingNights(sleep, TODAY)).toEqual(['2026-11-30']);
  });

  it('heures préremplies : médiane des dernières nuits, sinon 23:00 / 07:00', () => {
    expect(defaultNight({})).toEqual({ bed: '23:00', wake: '07:00' });
    expect(defaultNight({
      '2026-11-29': { bed: '23:30', wake: '07:00' },
      '2026-11-30': { bed: '00:30', wake: '07:30' },
      '2026-12-01': { bed: '23:50', wake: '06:40' },
    })).toEqual({ bed: '23:50', wake: '07:00' });
  });
});

describe('analyse', () => {
  const sleep = {
    // Semaine (réveils du lundi au vendredi) puis week-end (samedi 28, dimanche 29).
    '2026-11-23': { bed: '23:30', wake: '06:30' },
    '2026-11-24': { bed: '00:30', wake: '06:30' },
    '2026-11-25': { bed: '23:00', wake: '06:30' },
    '2026-11-28': { bed: '00:00', wake: '08:30' },
    '2026-11-29': { bed: '23:45', wake: '08:00' },
  };
  const naps = { '2026-11-25': [{ start: '13:00', end: '13:40' }] };

  it('durées, régularité autour de minuit, décalage du week-end, siestes', () => {
    const s = sleepStats(sleep, naps, '2026-11-23', '2026-11-29', TODAY);
    expect(s.days).toBe(7);
    expect(s.nights).toBe(5);
    expect(s.minNight).toBe(360);
    expect(s.maxNight).toBe(510);
    expect(s.shortNights).toBe(1);
    // Coucher moyen : 23:30, 00:30, 23:00, 00:00, 23:45 → 23 h 45 (et non vers midi).
    expect(s.bedMean).toBe(23 * 60 + 45);
    expect(s.weekendWakeShift).toBe(105);
    expect(s.naps).toEqual({ count: 1, avg: 40, days: 1 });
    expect(s.avgTotal).toBeCloseTo(((420 + 360 + 450 + 510 + 495) + 40) / 5);
    expect(s.regularity).toBe('fair');
  });

  it('résumé texte pour le coach', () => {
    const s = sleepStats(sleep, naps, '2026-11-23', '2026-11-29', TODAY);
    const text = sleepSummaryText('A + B · 23/11 → 29/11', s, null, 'Couché avant 23 h.');
    expect(text.split('\n')).toEqual([
      'Sommeil A + B · 23/11 → 29/11 · 5/7 nuits',
      'Durée moyenne 7 h 27 · de 6 h à 8 h 30 · 1 nuit < 7 h',
      `Coucher 23 h 45 ± ${formatSleepDuration(s.bedSd ?? 0)} · Lever 7 h 12 ± ${formatSleepDuration(s.wakeSd ?? 0)} · Assez régulier`,
      'Week-end : lever +1 h 45',
      'Siestes : 1 · 40 min en moyenne · total moyen 7 h 35 / jour',
      'Consignes du coach : Couché avant 23 h.',
    ]);
  });

  it('barres : position sur l’axe 20 h → 12 h, nuits manquantes, siestes', () => {
    const bars = nightBars(sleep, naps, '2026-11-24', '2026-11-26');
    expect(bars.map((b) => b.bar)).toEqual([
      { from: 270, to: 630, minutes: 360, tone: 'mid' },
      { from: 180, to: 630, minutes: 450, tone: 'good' },
      null,
    ]);
    expect(bars.map((b) => b.napMinutes)).toEqual([0, 40, 0]);
  });
});

describe('périodes du bilan sommeil (une par semaine)', () => {
  const state: CycleState = { current: 'A', startedOn: '2026-11-30', lengthDays: 14, extraDays: 0 };

  it('semaines du lundi au dimanche, en cours comprise, avec le bloc de la semaine', () => {
    expect(sleepPeriods(state, '2026-12-09', 3)).toEqual([
      { start: '2026-12-07', end: '2026-12-13', inProgress: true, cycle: 'A' },
      { start: '2026-11-30', end: '2026-12-06', inProgress: false, cycle: 'A' },
      { start: '2026-11-23', end: '2026-11-29', inProgress: false, cycle: 'B' },
    ]);
    expect(sleepPeriods(null, '2026-12-09', 1)[0]?.cycle).toBeNull();
  });

  it('semaine passée mise en avant du lundi au mercredi', () => {
    expect(freshSleepPeriod(state, '2026-12-09')).toEqual({ start: '2026-11-30', end: '2026-12-06', inProgress: false, cycle: 'A' });
    expect(freshSleepPeriod(state, '2026-12-10')).toBeNull();
  });
});
