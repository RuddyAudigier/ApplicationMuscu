import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRecapImage, type RecapImageModel } from '@/platform/shareImage';

function model(exercises: number, seriesPer: number, over: Partial<RecapImageModel> = {}): RecapImageModel {
  return {
    dateLine: 'Mardi 1 décembre 2026 · 1 h 12',
    cycle: 'A',
    title: 'Haut du corps',
    stats: [
      { value: '4', label: 'PR', accent: true },
      { value: '14', label: 'séries', accent: false },
      { value: '5', label: 'exercices', accent: false },
    ],
    mood: 'Pas très motivé au début.',
    warmup: [{ name: 'Vélo', detail: '5 min' }],
    exercises: Array.from({ length: exercises }, (_, i) => ({
      name: `Exercice ${String(i)}`,
      variant: 'Classique',
      energy: 3 + (i % 8),
      setup: i === 0 ? 'Banc cran 3' : '',
      warmups: i === 0 ? ['10 × 40 kg', '5 × 60 kg'] : [],
      series: Array.from({ length: seriesPer }, (_, j) => ({
        n: j + 1,
        perf: '6 × 82,5 kg',
        variant: '',
        rpe: 'RPE 9',
        tag: j === 0 ? { text: 'Prise de données', kind: 'pr' as const } : { text: 'égalé', kind: 'equaled' as const },
      })),
      note: i === 0 ? 'Tension dans le biceps gauche.' : '',
    })),
    footerLeft: '4 PR (dont 1 prise de données) · 2 égalés · 8 sous le record',
    footerRight: 'Cycle A',
    ...over,
  };
}

interface Drawn { t: string; x: number; y: number; font: string; fill: string }

function mockCanvas(blob: Blob | null = new Blob(['x'], { type: 'image/png' })) {
  const calls: Drawn[] = [];
  const noop = vi.fn();
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    lineCap: '',
    lineJoin: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    fillRect: noop,
    fill: noop,
    stroke: noop,
    scale: noop,
    setLineDash: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arcTo: noop,
    measureText: (t: string) => ({ width: t.length * 12 }),
    fillText: vi.fn((t: string, x: number, y: number) => {
      calls.push({ t, x, y, font: ctx.font, fill: ctx.fillStyle });
    }),
  };
  const sizes: { w: number; h: number }[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    sizes.push({ w: this.width, h: this.height });
    return ctx as unknown as CanvasRenderingContext2D;
  });
  const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
    cb(blob);
  });
  return { calls, sizes, toBlob };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('renderRecapImage', () => {
  it('1080 px wide, taller with more exercises (no truncation)', async () => {
    const m = mockCanvas();
    await renderRecapImage(model(2, 3));
    // getContext : mesure (canvas vide), puis rendu au format final.
    const small = m.sizes[1];
    await renderRecapImage(model(12, 4));
    const big = m.sizes[3];
    expect(small?.w).toBe(1080);
    expect(big?.w).toBe(1080);
    expect(big?.h ?? 0).toBeGreaterThan((small?.h ?? 0) + 1500);
    expect(m.toBlob.mock.calls[0]?.[1]).toBe('image/png');
  });

  it('draws every section of the mockup', async () => {
    const m = mockCanvas();
    await renderRecapImage(model(2, 2));
    const texts = m.calls.map((c) => c.t);
    for (const t of [
      'mymuscle', 'Mardi 1 décembre 2026 · 1 h 12', 'A', 'Haut du corps', '4', 'PR', 'séries',
      'ÉTAT GÉNÉRAL', 'Pas très motivé au début.', 'ÉCHAUFFEMENT', 'Vélo', ' · 5 min',
      'Exercice 0', ' · Classique', '3/10', 'RÉGLAGE', 'Banc cran 3', 'CH.', '10 × 40 kg', '5 × 60 kg',
      '6 × 82,5 kg', 'RPE 9', 'Prise de données', 'égalé', 'RESSENTI', 'Tension dans le biceps gauche.',
      '4 PR (dont 1 prise de données) · 2 égalés · 8 sous le record', 'Cycle A',
    ]) expect(texts).toContain(t);
    // Énergie basse en orange, haute en citron.
    expect(m.calls.find((c) => c.t === '3/10')?.fill).toBe('#f5a43c');
    expect(m.calls.find((c) => c.t === 'RESSENTI')?.fill).toBe('#f5a43c');
  });

  it('wraps long texts instead of overflowing', async () => {
    const m = mockCanvas();
    await renderRecapImage(model(1, 1, { mood: 'mot '.repeat(120) }));
    const moodLines = m.calls.filter((c) => c.t.startsWith('mot'));
    expect(moodLines.length).toBeGreaterThan(3);
    for (const l of moodLines) expect(l.t.length * 12).toBeLessThanOrEqual(1080 - 144 - 52);
  });

  it('skips empty sections', async () => {
    const m = mockCanvas();
    await renderRecapImage(model(1, 1, { mood: null, warmup: [], cycle: null }));
    const texts = m.calls.map((c) => c.t);
    expect(texts).not.toContain('ÉTAT GÉNÉRAL');
    expect(texts).not.toContain('ÉCHAUFFEMENT');
  });

  it('throws exact French errors', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await expect(renderRecapImage(model(1, 1))).rejects.toThrow("Impossible de générer l'image récap.");
    vi.restoreAllMocks();
    mockCanvas(null);
    await expect(renderRecapImage(model(1, 1))).rejects.toThrow("Impossible de finaliser l'image récap.");
  });
});
