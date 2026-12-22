import { describe, expect, it } from 'vitest';
import { sampleReport } from './fixtures';
import {
  formatDuration,
  formatPerf,
  dayAndDate,
  outcomeLine,
  recapFileName,
  recapImageModel,
  reportFileName,
  reportPdfModel,
  shortDate,
  summaryLine,
} from '@/features/report/format';

describe('report format', () => {
  it('formats dates, durations and perfs in French', () => {
    expect(shortDate('2026-11-23')).toBe('lundi 23/11');
    expect(dayAndDate('2026-11-23')).toBe('lundi 23/11/2026');
    expect(shortDate('bad')).toBe('bad');
    expect(dayAndDate('bad')).toBe('bad');
    expect(formatDuration(52)).toBe('52 min');
    expect(formatDuration(65)).toBe('1 h 05');
    expect(formatDuration(-3)).toBe('0 min');
    expect(formatPerf({ reps: 5, weight: 82.5 })).toBe('5 × 82,5 kg');
  });

  it('summarises with French plurals', () => {
    expect(summaryLine(sampleReport)).toBe('2 PR · 3 séries · 2 exercices');
    expect(summaryLine({ ...sampleReport, prCount: 0, seriesCount: 1, exerciseCount: 1 })).toBe('0 PR · 1 série · 1 exercice');
  });

  it('sanitizes the file name', () => {
    expect(reportFileName(sampleReport)).toBe('compte-rendu-haut-du-corps-2026-11-23.pdf');
    expect(reportFileName({ title: 'Épaules / Bras ! (A2)', date: '2026-11-23' })).toBe(
      'compte-rendu-epaules-bras-a2-2026-11-23.pdf',
    );
    expect(reportFileName({ title: '***', date: '../..' })).toBe('compte-rendu-seance-date.pdf');
    expect(reportFileName({ title: 'x'.repeat(100), date: '2026-11-23' })).toMatch(/^compte-rendu-x{48}-2026-11-23\.pdf$/);
  });

  it('builds the PDF model with cycle, summary and PR kinds', () => {
    const m = reportPdfModel(sampleReport, new Date(2026, 10, 24));
    expect(m.title).toBe('Compte rendu · Haut du corps');
    expect(m.meta).toEqual(['Cycle A', 'Séance du lundi 23/11/2026', 'Durée : 52 min']);
    expect(m.summary).toBe('2 PR · 3 séries · 2 exercices');
    expect(m.columns).toEqual(['Série', 'Variante', 'Reps × Poids', 'RPE', 'PR']);
    expect(m.sections[0]?.rows).toEqual([
      ['S1', 'Classique', '4 × 100 kg', '9', 'PR reps'],
      ['S2', 'Pausé 2 ct', '5 × 82,5 kg', '9', '—'],
    ]);
    expect(m.sections[1]).toMatchObject({ heading: 'Curl', caption: '1 série', notes: [] });
    expect(m.sections[1]?.rows[0]?.[4]).toBe('PR hybride');
    expect(m.footer).toBe('MyMuscle · généré le 24/11/2026');
    const noCycle = reportPdfModel({
      ...sampleReport,
      cycle: null,
      exercises: [{ exerciseId: 'x', energy: null, warmupSets: [], variant: 'Classique', setup: '', note: '', name: 'X', seriesLabel: '1 série', series: [{ n: 1, variant: 'Classique', reps: 1, weight: 1, rpe: 8, isPr: true, prKind: null, status: 'pr' }] }],
    });
    expect(noCycle.meta[0]).toBe('Hors cycle');
    expect(noCycle.sections[0]?.rows[0]?.[4]).toBe('PR');
  });

  const [benchEx, curlEx] = sampleReport.exercises;
  if (!benchEx || !curlEx) throw new Error('fixture');
  const rich = {
    ...sampleReport,
    prCount: 3,
    mood: '  Un peu faible.  ',
    warmup: [{ name: 'Vélo', detail: '5 min' }],
    exercises: [
      {
        ...benchEx,
        energy: 8,
        setup: 'Banc cran 3',
        note: 'Tension biceps',
        warmupSets: [{ reps: 10, weight: 40 }, { reps: 5, weight: null }],
        series: [
          ...benchEx.series,
          { n: 3, variant: 'Classique', reps: 12, weight: 40, rpe: 9, isPr: true, prKind: 'donnees' as const, status: 'pr' as const },
          { n: 4, variant: 'Classique', reps: 4, weight: 100, rpe: 9, isPr: false, prKind: null, status: 'equaled' as const },
        ],
      },
      curlEx,
    ],
  };

  it('counts data captures as PR and equaled / below series', () => {
    expect(summaryLine(rich)).toBe('3 PR (dont 1 prise de données) · 3 séries · 2 exercices');
    expect(outcomeLine(rich)).toBe('3 PR (dont 1 prise de données) · 1 égalé · 1 sous le record');
  });

  it('PDF : énergie dans le titre, réglage, chauffe et ressenti sous les séries, état général sans forme', () => {
    const m = reportPdfModel(rich, new Date(2026, 10, 24));
    expect(m.meta).toEqual(['Cycle A', 'Séance du lundi 23/11/2026', 'Durée : 52 min', 'État général : Un peu faible.']);
    expect(m.sections[0]?.heading).toBe('Développé couché · Énergie 8/10');
    expect(m.sections[0]?.notes).toEqual(['Réglage : Banc cran 3', 'Chauffe : 10 × 40 kg, 5 reps', 'Ressenti : Tension biceps']);
    expect(m.sections[0]?.rows.map((r) => r[4])).toEqual(['PR reps', '—', 'Prise de données', 'égalé']);
  });

  it('builds the recap image model with every exercise', () => {
    const m = recapImageModel(rich);
    expect(m.dateLine).toBe('Lundi 23 novembre 2026 · 52 min');
    expect(m).toMatchObject({ cycle: 'A', title: 'Haut du corps', mood: 'Un peu faible.', footerRight: 'Cycle A' });
    expect(m.stats).toEqual([
      { value: '3', label: 'PR', accent: true },
      { value: '3', label: 'séries', accent: false },
      { value: '2', label: 'exercices', accent: false },
    ]);
    expect(m.exercises).toHaveLength(2);
    expect(m.exercises[0]).toMatchObject({
      name: 'Développé couché', energy: 8, setup: 'Banc cran 3', note: 'Tension biceps', warmups: ['10 × 40 kg', '5 reps'],
    });
    expect(m.exercises[0]?.series.map((s) => s.tag)).toEqual([
      { text: 'PR reps', kind: 'pr' },
      { text: '—', kind: 'none' },
      { text: 'Prise de données', kind: 'pr' },
      { text: 'égalé', kind: 'equaled' },
    ]);
    expect(m.footerLeft).toBe('3 PR (dont 1 prise de données) · 1 égalé · 1 sous le record');
    expect(recapImageModel({ ...rich, cycle: null, mood: ' ' })).toMatchObject({ cycle: null, mood: null, footerRight: 'Hors cycle' });
    expect(recapFileName(rich)).toBe('recap-haut-du-corps-2026-11-23.png');
  });
});
