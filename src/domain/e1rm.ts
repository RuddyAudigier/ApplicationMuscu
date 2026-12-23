import { toNumber } from './numbers';

/** Au-delà, la formule n'a plus de sens (50 × 40 kg donnerait 107 kg). */
const MAX_REPS = 30;

/** e1RM d'Epley : `weight × (1 + reps / 30)` ; `null` si invalide, ≤ 0 ou plus de 30 reps. */
export function e1rm(weight: unknown, reps: unknown): number | null {
  const w = toNumber(weight);
  const r = toNumber(reps);
  if (w === null || r === null || w <= 0 || r <= 0 || r > MAX_REPS) return null;
  return w * (1 + r / 30);
}

/** Arrondi au dixième, `null` si non fini. */
export function roundE1rm(v: number | null): number | null {
  if (v === null || !Number.isFinite(v)) return null;
  return Math.round(v * 10) / 10;
}
