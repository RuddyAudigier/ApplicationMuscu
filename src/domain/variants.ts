import type { Exercise, ExerciseDraft, Id, Performance, Variant } from './model';
import { normalizeSearch, normalizeVariantName } from './names';

export const DEFAULT_VARIANT = 'Touch and Go';

const lower = (s: string): string => s.toLocaleLowerCase('fr-FR');

const defaultVariant = (exerciseId: Id | null): Variant => ({
  id: null, exerciseId, name: DEFAULT_VARIANT, isDefault: true,
});

/** Variantes nettoyées (noms vides et doublons retirés) avec une seule par défaut ; jamais vide. */
export function normalizeVariants(list: unknown, exerciseId: Id | null): Variant[] {
  const items: unknown[] = Array.isArray(list) ? list : [];
  const unique = new Map<string, Variant>();
  for (const item of items) {
    const obj = typeof item === 'object' && item !== null ? (item as Record<string, unknown>) : null;
    const rawName = typeof item === 'string' ? item : obj?.['name'];
    if (typeof rawName !== 'string') continue;
    const name = rawName.trim();
    if (!name) continue;
    const key = lower(name);
    if (unique.has(key)) continue;
    const id = obj?.['id'];
    const exId = obj?.['exerciseId'];
    unique.set(key, {
      id: typeof id === 'string' && id ? id : null,
      exerciseId: typeof exId === 'string' && exId ? exId : exerciseId,
      name,
      isDefault: Boolean(obj?.['isDefault']),
    });
  }
  const out = Array.from(unique.values());
  if (out.length === 0) return [defaultVariant(exerciseId)];
  let defaultIndex = out.findIndex((v) => v.isDefault);
  if (defaultIndex < 0) {
    defaultIndex = out.findIndex((v) => lower(v.name) === lower(DEFAULT_VARIANT));
    if (defaultIndex < 0) defaultIndex = 0;
  }
  return out.map((v, i) => ({ ...v, isDefault: i === defaultIndex }));
}

/** Variante par défaut de la liste (sinon la première, sinon « Classique »). */
export function getDefaultVariant(list: Variant[]): Variant {
  return list.find((v) => v.isDefault) ?? list[0] ?? defaultVariant(null);
}

/**
 * Identité unique perf ↔ variante (tableau des records ET détection de PR) :
 * ids égaux quand les deux en ont un ; sinon nom normalisé (vide = « Touch and Go »).
 * Ainsi une variante recréée sous un ancien nom ne récupère pas les records de l'ancienne.
 */
export function sameVariant(
  p: Pick<Performance, 'variantId' | 'variantName'>,
  v: Pick<Variant, 'id' | 'name'>,
): boolean {
  if (p.variantId && v.id) return p.variantId === v.id;
  return normalizeVariantName(p.variantName) === normalizeVariantName(v.name);
}

/** La performance a été faite avec cette variante (même règle que la détection de PR). */
export function variantMatches(v: Variant, p: Pick<Performance, 'variantId' | 'variantName'>): boolean {
  return sameVariant(p, v);
}

/** Libellé affiché : la variante par défaut (`'Touch and Go'` en base) s'affiche « Classique ». */
export function variantLabel(name: string): string {
  return normalizeVariantName(name) === normalizeVariantName(DEFAULT_VARIANT) ? 'Classique' : name;
}

/** Deux variantes portent le même nom (casse ignorée). */
export function hasDuplicateVariantNames(list: Variant[]): boolean {
  const seen = new Set<string>();
  for (const v of list) {
    const key = lower(v.name.trim());
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}

const variantNameKey = (name: string): string => normalizeSearch(variantLabel(name.trim())).replace(/\s+/g, ' ');

/** Identité stable d'une variante : son id, sinon son nom (base sans table de variantes). */
export function variantKey(v: Variant): string {
  return v.id ?? `name:${v.name}`;
}

/**
 * Valide un nom de variante (D11 : un nom déjà pris est refusé avec message).
 * « Classique » et « Touch and Go » désignent la variante par défaut.
 * `exceptKey` : la variante renommée (son propre nom ne compte pas).
 */
export function variantNameError(name: string, variants: Variant[], exceptKey: string | null = null): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Donne un nom à la variante.';
  const key = variantNameKey(trimmed);
  const taken = variants.some((v) => variantKey(v) !== exceptKey && variantNameKey(v.name) === key);
  return taken ? 'Une variante porte déjà ce nom.' : null;
}

/** Brouillon complet à envoyer au repo : seules les variantes changent. */
export function draftWith(exercise: Exercise, variants: Variant[]): ExerciseDraft {
  return {
    name: exercise.name,
    description: exercise.description,
    muscleGroups: exercise.muscleGroups,
    variants,
  };
}

/** Nouvelle variante : id `null`, le repo renvoie l'id réel (D11). */
export function newVariant(exercise: Exercise, name: string): Variant {
  return { id: null, exerciseId: exercise.id, name: name.trim(), isDefault: false };
}

