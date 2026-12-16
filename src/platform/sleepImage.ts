import { AXIS_SPAN, type NightBar, type SleepTone } from '@/domain/sleep';
import {
  C, CONTENT_W, DISPLAY, font, PAD_BOTTOM, PAD_TOP, PAD_X, Painter, renderImage, SECTION_GAP, W,
} from './shareImage';

/** Bilan sommeil prêt à dessiner (textes déjà formatés). */
export interface SleepImageModel {
  title: string;
  dateLine: string;
  stats: { value: string; label: string; accent: boolean }[];
  /** Lignes « libellé · valeur » (coucher, lever, week-end, siestes…). */
  lines: { label: string; value: string }[];
  bars: { label: string; night: NightBar; duration: string; nap: string }[];
  advice: string;
}

const TONE: Record<SleepTone, string> = { good: C.accent, mid: C.light, short: C.alert };
const AXIS_TICKS = [
  { at: 0, label: '20 h' }, { at: 240, label: '0 h' }, { at: 480, label: '4 h' }, { at: 720, label: '8 h' }, { at: 960, label: '12 h' },
];

/** Dessine (ou mesure) l'image du bilan sommeil ; renvoie sa hauteur totale. */
function paint(p: Painter, m: SleepImageModel): number {
  let y = PAD_TOP;
  const right = W - PAD_X;

  const brandW = p.text('mymuscle', PAD_X, y + 34, font(700, 34, DISPLAY), C.text, 'left', -0.7);
  p.text('.', PAD_X + brandW, y + 34, font(700, 34, DISPLAY), C.accent);
  p.text(m.dateLine, right, y + 32, font(400, 26), C.muted, 'right');
  y += 64;

  const titleLines = p.lines(m.title, font(700, 72, DISPLAY), CONTENT_W);
  titleLines.forEach((line, i) => {
    p.text(line, PAD_X, y + 62 + i * 76, font(700, 72, DISPLAY), C.text, 'left', -2);
  });
  y += titleLines.length * 76 + 20;

  const tileW = (CONTENT_W - 16 * (m.stats.length - 1)) / Math.max(1, m.stats.length);
  m.stats.forEach((t, i) => {
    const x = PAD_X + i * (tileW + 16);
    p.box(x, y, tileW, 124, 20, C.surface);
    p.text(t.value, x + 24, y + 68, font(700, 44, DISPLAY), t.accent ? C.accent : C.text);
    p.text(t.label, x + 24, y + 100, font(400, 22), C.muted);
  });
  y += 124;

  if (m.lines.length > 0) {
    y += SECTION_GAP;
    const h = 22 + m.lines.length * 44 + 10;
    p.box(PAD_X, y, CONTENT_W, h, 20, C.surface);
    m.lines.forEach((l, i) => {
      const base = y + 22 + 30 + i * 44;
      p.text(l.label, PAD_X + 26, base, font(400, 26), C.muted);
      p.text(l.value, right - 26, base, font(600, 26), C.soft, 'right');
    });
    y += h;
  }

  if (m.bars.length > 0) {
    y += SECTION_GAP;
    p.text('NUITS', PAD_X, y + 18, font(600, 18), C.muted, 'left', 1);
    y += 36;
    const labelW = 110;
    const durW = 190;
    const axisX = PAD_X + labelW;
    const axisW = CONTENT_W - labelW - durW;
    const scale = axisW / AXIS_SPAN;
    for (const t of AXIS_TICKS) {
      p.text(t.label, axisX + t.at * scale, y + 20, font(400, 18), C.subtle, 'center');
    }
    y += 34;
    const rowH = 40;
    m.bars.forEach((b, i) => {
      const top = y + i * rowH;
      p.text(b.label, PAD_X, top + 27, font(400, 22), C.light);
      p.box(axisX, top + 8, axisW, 24, 12, C.surface);
      const bar = b.night.bar;
      if (bar) {
        p.box(axisX + bar.from * scale, top + 8, Math.max(8, (bar.to - bar.from) * scale), 24, 12, TONE[bar.tone]);
      } else {
        p.stroke(axisX + 1, top + 9, axisW - 2, 22, 11, C.dashed, 2, [8, 6]);
      }
      p.text(b.duration, right, top + 27, font(600, 22), bar ? C.soft : C.subtle, 'right');
      if (b.nap !== '') p.text(b.nap, right - p.width(b.duration, font(600, 22)) - 12, top + 27, font(400, 20), C.muted, 'right');
    });
    y += m.bars.length * rowH;
  }

  if (m.advice.trim() !== '') {
    y += SECTION_GAP;
    const lines = p.lines(m.advice.trim(), font(400, 26), CONTENT_W - 52);
    const h = 22 + 22 + 10 + lines.length * 35 + 22;
    p.box(PAD_X, y, CONTENT_W, h, 20, C.surface);
    p.text('CONSIGNES DU COACH', PAD_X + 26, y + 39, font(600, 18), C.accent, 'left', 1);
    lines.forEach((line, i) => {
      p.text(line, PAD_X + 26, y + 81 + i * 35, font(400, 26), C.soft);
    });
    y += h;
  }

  return Math.ceil(y + PAD_BOTTOM);
}

/** Image PNG du bilan sommeil (1080 px de large, noir & citron). */
export function renderSleepImage(model: SleepImageModel): Promise<Blob> {
  return renderImage((p) => paint(p, model), "l'image du bilan sommeil");
}
