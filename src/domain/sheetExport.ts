import type { Exercise, Performance } from './model';
import { DEFAULT_VARIANT } from './variants';
import { recordCells } from './workout';

/** Un record du Sheet : reps, poids (kg), date ISO. */
type SheetRecord = [number, number, string];

/** Bloc « variante | RM | Poids | Date » d'un onglet d'exercice. */
interface SheetVariant {
  name: string;
  records: SheetRecord[];
}

/** Onglet d'un exercice : un bloc par variante ayant au moins un record. */
interface SheetExercise {
  name: string;
  variants: SheetVariant[];
}

/** Contenu envoyé au script Google Apps Script du Sheet. */
export interface SheetPayload {
  exercises: SheetExercise[];
}

/**
 * Tous les records, comme dans « Mes records » (cases dominées omises),
 * regroupés par exercice puis variante ; exercices et variantes sans record ignorés.
 * Nom brut de la variante (« Touch and Go », pas le libellé « Classique ») : c'est celui du Sheet.
 */
export function sheetPayload(exercises: Exercise[], perfs: Performance[]): SheetPayload {
  const out: SheetExercise[] = [];
  for (const exercise of exercises) {
    const variants: SheetVariant[] = [];
    for (const variant of exercise.variants) {
      const records: SheetRecord[] = [];
      recordCells(perfs, exercise.id, variant).forEach((p, i) => {
        if (p !== null) records.push([i + 1, p.weight ?? 0, p.performanceDate]);
      });
      if (records.length > 0) variants.push({ name: variant.name.trim() || DEFAULT_VARIANT, records });
    }
    if (variants.length > 0) out.push({ name: exercise.name, variants });
  }
  return { exercises: out };
}

