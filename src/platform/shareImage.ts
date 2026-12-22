/**
 * Image récap de séance à envoyer au coach (PNG, largeur fixe 1080 px, hauteur selon le contenu).
 * Rendu canvas fidèle à la maquette « Récap séance coach » : noir & citron, une carte par exercice.
 */

type RecapTagKind = 'pr' | 'equaled' | 'none';

export interface RecapImageModel {
  /** « Mardi 1 décembre 2026 · 1 h 12 » */
  dateLine: string;
  /** Lettre du cycle (pavé citron), `null` hors cycle. */
  cycle: string | null;
  title: string;
  stats: { value: string; label: string; accent: boolean }[];
  /** État général (texte libre), `null` si vide. */
  mood: string | null;
  warmup: { name: string; detail: string }[];
  exercises: {
    name: string;
    /** « Classique », `''` si aucune série. */
    variant: string;
    energy: number | null;
    /** Réglage de la variante, `''` si aucun. */
    setup: string;
    /** Chauffes, une par ligne (« 10 × 40 kg »). */
    warmups: string[];
    /** `variant` : écrite sous la série quand l'exercice en mélange plusieurs, sinon `''`. */
    series: { n: number; perf: string; variant: string; rpe: string; tag: { text: string; kind: RecapTagKind } }[];
    /** Ressenti du jour, `''` si aucun. */
    note: string;
  }[];
  footerLeft: string;
  footerRight: string;
}

export const W = 1080;
export const PAD_X = 72;
export const PAD_TOP = 72;
export const PAD_BOTTOM = 64;
export const SECTION_GAP = 40;
export const CONTENT_W = W - PAD_X * 2;

/** Palette noir & citron des images partagées. */
export const C = {
  bg: '#0a0a0a',
  surface: '#161614',
  surface2: '#1f1f1b',
  text: '#f5f5f0',
  soft: '#e8e8e0',
  light: '#c9c9bf',
  muted: '#a3a39b',
  subtle: '#7a7a72',
  rule: '#26261f',
  dashed: '#3a3a34',
  empty: '#2e2e28',
  midBorder: '#5a5a52',
  alert: '#f5a43c',
  accent: '#d4f53c',
  onAccent: '#0a0a0a',
};

export const DISPLAY = "'Space Grotesk', Inter, system-ui, sans-serif";
const BODY = 'Inter, system-ui, sans-serif';
/** Police canvas (« 700 36px Inter »). */
export const font = (weight: number, size: number, family = BODY): string => `${String(weight)} ${String(size)}px ${family}`;

/** Le canvas plafonne vers 16 M pixels sur certains appareils : au-delà, l'image est réduite. */
const MAX_PIXELS = 15_000_000;

type Ctx = CanvasRenderingContext2D;

function setSpacing(ctx: Ctx, px: number): void {
  if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${String(px)}px`;
}

/** Découpe un texte en lignes tenant dans `width` (mots trop longs coupés au caractère). */
function wrap(ctx: Ctx, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter((w) => w !== '')) {
      const candidate = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(candidate).width <= width) {
        line = candidate;
        continue;
      }
      if (line !== '') lines.push(line);
      line = '';
      let rest = word;
      while (ctx.measureText(rest).width > width && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > width) cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line);
  }
  return lines;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Peintre : mesure toujours, ne dessine que si `draw`. */
/** Dessin en deux passes : mesure (`draw` = false) puis rendu. */
export class Painter {
  constructor(readonly ctx: Ctx, readonly draw: boolean) {}

  text(str: string, x: number, y: number, f: string, color: string, align: CanvasTextAlign = 'left', spacing = 0): number {
    const { ctx } = this;
    ctx.font = f;
    setSpacing(ctx, spacing);
    const w = ctx.measureText(str).width;
    if (this.draw) {
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(str, x, y);
    }
    setSpacing(ctx, 0);
    return w;
  }

  width(str: string, f: string, spacing = 0): number {
    this.ctx.font = f;
    setSpacing(this.ctx, spacing);
    const w = this.ctx.measureText(str).width;
    setSpacing(this.ctx, 0);
    return w;
  }

  lines(str: string, f: string, width: number): string[] {
    this.ctx.font = f;
    return wrap(this.ctx, str, width);
  }

  box(x: number, y: number, w: number, h: number, r: number, fill: string): void {
    if (!this.draw) return;
    roundRect(this.ctx, x, y, w, h, r);
    this.ctx.fillStyle = fill;
    this.ctx.fill();
  }

  stroke(x: number, y: number, w: number, h: number, r: number, color: string, lineWidth: number, dash: number[] = []): void {
    if (!this.draw) return;
    const { ctx } = this;
    roundRect(ctx, x, y, w, h, r);
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  rule(x: number, y: number, w: number, color: string): void {
    if (!this.draw) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, 1);
  }

  check(x: number, y: number, color: string): void {
    if (!this.draw) return;
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 6, y - 2);
    ctx.lineTo(x + 17, y - 15);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

const energyColors = (e: number): { fill: string; border: string; text: string } =>
  e <= 3
    ? { fill: C.alert, border: C.alert, text: C.alert }
    : e >= 8
      ? { fill: C.accent, border: C.accent, text: C.accent }
      : { fill: C.light, border: C.midBorder, text: C.text };

const PILE_W = 2 + 4 + 10 * 9 + 9 * 3 + 4 + 2;
const PILE_H = 34;

/** Pile d'énergie (10 segments) + « 8/10 » ; renvoie la largeur. */
function energyPile(p: Painter, energy: number, right: number, top: number): number {
  const label = `${String(energy)}/10`;
  const labelW = p.width(label, font(700, 22));
  const x = right - labelW - 10 - PILE_W;
  const col = energyColors(energy);
  p.stroke(x + 1, top + 1, PILE_W - 2, PILE_H - 2, 8, col.border, 2);
  for (let i = 0; i < 10; i += 1) {
    p.box(x + 6 + i * 12, top + 6, 9, 22, 2, i < energy ? col.fill : C.empty);
  }
  p.text(label, right, top + 25, font(700, 22), col.text, 'right');
  return labelW + 10 + PILE_W;
}

type RecapExercise = RecapImageModel['exercises'][number];

/** Zone de contenu d'une carte d'exercice : bord gauche et largeur utile. */
interface CardBox { cx: number; cw: number }

/** Partie de carte mesurée : sa hauteur est connue avant le dessin (fond de carte d'abord). */
type Deferred = () => void;

/** En-tête : marque « mymuscle. » à gauche, date à droite. Renvoie le `y` suivant. */
function paintBrand(p: Painter, m: RecapImageModel, y: number): number {
  const brandW = p.text('mymuscle', PAD_X, y + 34, font(700, 34, DISPLAY), C.text, 'left', -0.7);
  p.text('.', PAD_X + brandW, y + 34, font(700, 34, DISPLAY), C.accent);
  p.text(m.dateLine, W - PAD_X, y + 32, font(400, 26), C.muted, 'right');
  return y + 44 + 20;
}

/** Pavé du cycle (s'il y en a un) et nom de la séance, sur plusieurs lignes si besoin. */
function paintTitle(p: Painter, m: RecapImageModel, y: number): number {
  const titleX = m.cycle ? PAD_X + 76 + 20 : PAD_X;
  const titleLines = p.lines(m.title, font(700, 72, DISPLAY), W - PAD_X - titleX);
  if (m.cycle) {
    p.box(PAD_X, y, 76, 76, 20, C.accent);
    p.text(m.cycle, PAD_X + 38, y + 54, font(700, 44, DISPLAY), C.onAccent, 'center');
  }
  titleLines.forEach((line, i) => {
    p.text(line, titleX, y + 62 + i * 76, font(700, 72, DISPLAY), C.text, 'left', -2);
  });
  return y + Math.max(76, titleLines.length * 76) + 20;
}

/** Tuiles de chiffres (PR, séries, exercices), réparties sur toute la largeur. */
function paintTiles(p: Painter, m: RecapImageModel, y: number): number {
  const tileW = (CONTENT_W - 16 * (m.stats.length - 1)) / Math.max(1, m.stats.length);
  m.stats.forEach((t, i) => {
    const x = PAD_X + i * (tileW + 16);
    p.box(x, y, tileW, 124, 20, C.surface);
    p.text(t.value, x + 24, y + 22 + 46, font(700, 52, DISPLAY), t.accent ? C.accent : C.text);
    p.text(t.label, x + 24, y + 22 + 52 + 6 + 20, font(400, 22), C.muted);
  });
  return y + 124;
}

/** Carte « État général » (texte libre), absente si vide. */
function paintMood(p: Painter, mood: string | null, y: number): number {
  if (!mood) return y;
  const top = y + SECTION_GAP;
  const lines = p.lines(mood, font(400, 26), CONTENT_W - 52);
  const h = 22 + 22 + 10 + lines.length * 35 + 22;
  p.box(PAD_X, top, CONTENT_W, h, 20, C.surface);
  p.text('ÉTAT GÉNÉRAL', PAD_X + 26, top + 22 + 17, font(600, 18), C.muted, 'left', 1);
  lines.forEach((line, i) => {
    p.text(line, PAD_X + 26, top + 22 + 22 + 10 + 27 + i * 35, font(400, 26), C.soft);
  });
  return top + h;
}

/** Éléments d'échauffement répartis en lignes : chacun reste entier, passe à la ligne s'il déborde. */
function warmupRows(p: Painter, warmup: RecapImageModel['warmup'], innerW: number): { x: number; name: string; detail: string }[][] {
  const rows: { x: number; name: string; detail: string }[][] = [[]];
  let x = 0;
  for (const w of warmup) {
    const detail = w.detail === '' ? '' : ` · ${w.detail}`;
    const itemW = 28 + p.width(w.name, font(400, 24)) + p.width(detail, font(400, 24));
    if ((rows[rows.length - 1]?.length ?? 0) > 0 && x + itemW > innerW) {
      rows.push([]);
      x = 0;
    }
    (rows[rows.length - 1] ?? []).push({ x, name: w.name, detail });
    x += itemW + 28;
  }
  return rows;
}

/** Carte pointillée « Échauffement » : éléments cochés, en ligne. Absente si vide. */
function paintWarmup(p: Painter, warmup: RecapImageModel['warmup'], y: number): number {
  if (warmup.length === 0) return y;
  const top = y + SECTION_GAP;
  const rows = warmupRows(p, warmup, CONTENT_W - 52);
  const h = 22 + 22 + 12 + rows.length * 30 + (rows.length - 1) * 10 + 22;
  p.stroke(PAD_X + 1, top + 1, CONTENT_W - 2, h - 2, 20, C.dashed, 2, [10, 8]);
  p.text('ÉCHAUFFEMENT', PAD_X + 26, top + 22 + 17, font(600, 18), C.muted, 'left', 1);
  rows.forEach((row, r) => {
    const baseline = top + 22 + 22 + 12 + 24 + r * 40;
    for (const item of row) {
      const ix = PAD_X + 26 + item.x;
      p.check(ix, baseline, C.light);
      const nw = p.text(item.name, ix + 28, baseline, font(400, 24), C.light);
      if (item.detail) p.text(item.detail, ix + 28 + nw, baseline, font(400, 24), C.subtle);
    }
  });
  return top + h;
}

/** Nom de l'exercice, variante (à la suite si elle tient, sinon dessous) et pile d'énergie. */
function exerciseHead(p: Painter, ex: RecapExercise, { cx, cw }: CardBox, cy: number, parts: Deferred[]): number {
  const energyW = ex.energy === null ? 0 : p.width(`${String(ex.energy)}/10`, font(700, 22)) + 10 + PILE_W + 16;
  const nameLines = p.lines(ex.name, font(700, 36, DISPLAY), cw - energyW);
  const variant = ex.variant === '' ? '' : ` · ${ex.variant}`;
  const lastW = p.width(nameLines[nameLines.length - 1] ?? '', font(700, 36, DISPLAY));
  const variantInline = variant === '' || lastW + p.width(variant, font(500, 24)) <= cw - energyW;
  parts.push(() => {
    nameLines.forEach((line, i) => {
      p.text(line, cx, cy + 34 + i * 44, font(700, 36, DISPLAY), C.text);
    });
    if (variant !== '') {
      if (variantInline) p.text(variant, cx + lastW, cy + 34 + (nameLines.length - 1) * 44, font(500, 24), C.muted);
      else p.text(variant.slice(3), cx, cy + 34 + nameLines.length * 44 - 6, font(500, 24), C.muted);
    }
    if (ex.energy !== null) energyPile(p, ex.energy, cx + cw, cy + 4);
  });
  return cy + nameLines.length * 44 + (variantInline ? 0 : 32);
}

/** Réglage de la variante (« RÉGLAGE » puis le texte), absent si vide. */
function exerciseSetup(p: Painter, ex: RecapExercise, { cx, cw }: CardBox, cy: number, parts: Deferred[]): number {
  if (ex.setup === '') return cy;
  const t = cy + 14;
  const labelW = p.width('RÉGLAGE  ', font(600, 17), 0.7);
  const lines = p.lines(ex.setup, font(400, 22), cw - labelW);
  parts.push(() => {
    p.text('RÉGLAGE', cx, t + 22, font(600, 17), C.subtle, 'left', 0.7);
    lines.forEach((line, i) => {
      p.text(line, cx + labelW, t + 22 + i * 30, font(400, 22), C.muted);
    });
  });
  return t + lines.length * 30;
}

/** Séries de chauffe, une par ligne, entre deux filets. */
function exerciseWarmups(p: Painter, ex: RecapExercise, { cx, cw }: CardBox, cy: number, parts: Deferred[]): number {
  if (ex.warmups.length === 0) return cy;
  const t = cy + 14;
  const h = 10 + ex.warmups.length * 30 + (ex.warmups.length - 1) * 6 + 10;
  parts.push(() => {
    p.rule(cx, t, cw, C.rule);
    ex.warmups.forEach((w, i) => {
      const b = t + 10 + 24 + i * 36;
      p.text('CH.', cx, b - 2, font(600, 17), C.subtle, 'left', 0.7);
      p.text(w, cx + 56, b, font(500, 24), C.light);
    });
    p.rule(cx, t + h - 1, cw, C.rule);
  });
  return t + h;
}

const rowHeight = (s: RecapExercise['series'][number]): number => (s.variant === '' ? 48 : 80);

/**
 * Séries de travail en colonnes : n° (56) · reps × kg · RPE (120) · pastille
 * (PR citron, ou « égalé » / écart en texte), alignée à droite sur 210.
 */
function exerciseSeries(p: Painter, ex: RecapExercise, { cx, cw }: CardBox, cy: number, parts: Deferred[]): number {
  if (ex.series.length === 0) return cy;
  const t = cy + 14;
  parts.push(() => {
    let b = t + 30;
    ex.series.forEach((s) => {
      p.text(String(s.n), cx, b, font(400, 28), C.subtle);
      p.text(s.perf, cx + 56, b, font(600, 28), C.text);
      p.text(s.rpe, cx + cw - 210 - 120, b, font(400, 28), C.muted);
      const tagRight = cx + cw;
      if (s.tag.kind === 'pr') {
        const tagW = p.width(s.tag.text, font(700, 20)) + 28;
        p.box(tagRight - tagW, b - 26, tagW, 34, 17, C.accent);
        p.text(s.tag.text, tagRight - 14, b - 2, font(700, 20), C.onAccent, 'right');
      } else {
        p.text(s.tag.text, tagRight, b - 2, font(400, 20), s.tag.kind === 'equaled' ? C.muted : C.subtle, 'right');
      }
      if (s.variant !== '') p.text(s.variant, cx + 56, b + 30, font(400, 22), C.muted);
      b += rowHeight(s);
    });
  });
  return t + ex.series.reduce((h, s) => h + rowHeight(s), 0) - 10;
}

/** Encadré « Ressenti » du jour, absent si vide. */
function exerciseNote(p: Painter, ex: RecapExercise, { cx, cw }: CardBox, cy: number, parts: Deferred[]): number {
  if (ex.note === '') return cy;
  const t = cy + 18;
  const lines = p.lines(ex.note, font(400, 24), cw - 36);
  const h = 14 + 21 + 4 + lines.length * 32 + 14;
  parts.push(() => {
    p.box(cx, t, cw, h, 14, C.surface2);
    p.text('RESSENTI', cx + 18, t + 14 + 17, font(600, 17), C.alert, 'left', 0.7);
    lines.forEach((line, i) => {
      p.text(line, cx + 18, t + 14 + 21 + 4 + 24 + i * 32, font(400, 24), C.soft);
    });
  });
  return t + h;
}

/** Sections d'une carte d'exercice, dans l'ordre d'affichage. */
const EXERCISE_SECTIONS = [exerciseHead, exerciseSetup, exerciseWarmups, exerciseSeries, exerciseNote];

/**
 * Carte d'un exercice : les sections sont d'abord mesurées (hauteur de la carte),
 * puis dessinées par-dessus le fond. Renvoie le bas de la carte.
 */
function paintExercise(p: Painter, ex: RecapExercise, top: number): number {
  const box: CardBox = { cx: PAD_X + 28, cw: CONTENT_W - 56 };
  const parts: Deferred[] = [];
  const bottom = EXERCISE_SECTIONS.reduce((cy, section) => section(p, ex, box, cy, parts), top + 26);
  const h = bottom - top + 26;
  p.box(PAD_X, top, CONTENT_W, h, 24, C.surface);
  for (const draw of parts) draw();
  return top + h;
}

/** Une carte par exercice, espacées de 18 px. */
function paintExercises(p: Painter, exercises: RecapExercise[], y: number): number {
  if (exercises.length === 0) return y;
  return exercises.reduce((top, ex, idx) => paintExercise(p, ex, idx > 0 ? top + 18 : top), y + SECTION_GAP);
}

/** Pied : filet, bilan des séries à gauche (plusieurs lignes si besoin), cycle à droite. */
function paintFooter(p: Painter, m: RecapImageModel, y: number): number {
  const ruleY = y + SECTION_GAP;
  p.rule(PAD_X, ruleY, CONTENT_W, C.rule);
  const base = ruleY + 24;
  const dotW = p.text('● ', PAD_X, base + 22, font(400, 22), C.accent);
  const rightW = p.width(m.footerRight, font(400, 22));
  const leftLines = p.lines(m.footerLeft, font(400, 22), CONTENT_W - dotW - rightW - 24);
  leftLines.forEach((line, i) => {
    p.text(line, PAD_X + dotW, base + 22 + i * 30, font(400, 22), C.subtle);
  });
  p.text(m.footerRight, W - PAD_X, base + 22, font(400, 22), C.subtle, 'right');
  return base + leftLines.length * 30;
}

/** Sections de l'image récap, de haut en bas : chacune reçoit le `y` courant et renvoie le suivant. */
const RECAP_SECTIONS: ((p: Painter, m: RecapImageModel, y: number) => number)[] = [
  paintBrand,
  paintTitle,
  paintTiles,
  (p, m, y) => paintMood(p, m.mood, y),
  (p, m, y) => paintWarmup(p, m.warmup, y),
  (p, m, y) => paintExercises(p, m.exercises, y),
  paintFooter,
];

/** Dessine (ou mesure) l'image récap ; renvoie sa hauteur totale. */
function paint(p: Painter, m: RecapImageModel): number {
  const y = RECAP_SECTIONS.reduce((cur, section) => section(p, m, cur), PAD_TOP);
  return Math.ceil(y + PAD_BOTTOM);
}

/** Attend les polices de l'image ; à défaut, repli système. */
async function loadFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.all([
      document.fonts.load(font(700, 36, "'Space Grotesk'")),
      document.fonts.load(font(400, 24, 'Inter')),
      document.fonts.load(font(500, 24, 'Inter')),
      document.fonts.load(font(600, 24, 'Inter')),
      document.fonts.load(font(700, 24, 'Inter')),
    ]);
  } catch {
    // Polices indisponibles : repli système, l'image reste lisible.
  }
}

/** PNG du récap de séance à envoyer au coach. */
export async function renderRecapImage(model: RecapImageModel): Promise<Blob> {
  return renderImage((p) => paint(p, model), "l'image récap");
}

/**
 * Rendu PNG 1080 px de large : `draw` renvoie la hauteur (mesurée puis dessinée).
 * Erreurs exactes : « Impossible de générer {what}. » / « Impossible de finaliser {what}. ».
 */
export async function renderImage(draw: (p: Painter) => number, what: string): Promise<Blob> {
  await loadFonts();
  const measureCanvas = document.createElement('canvas');
  const measure = measureCanvas.getContext('2d');
  if (!measure) throw new Error(`Impossible de générer ${what}.`);
  const height = draw(new Painter(measure, false));

  const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (W * height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(W * scale);
  canvas.height = Math.floor(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(`Impossible de générer ${what}.`);
  ctx.scale(scale, scale);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, height);
  draw(new Painter(ctx, true));

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(`Impossible de finaliser ${what}.`));
    }, 'image/png');
  });
}
