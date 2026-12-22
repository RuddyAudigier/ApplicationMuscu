import type { Exercise, Performance, Variant } from '@/domain/model';
import { normalizeVariantName } from '@/domain/names';
import { classifyWorkout } from '@/domain/report';
import type { PrKind } from '@/domain/records';
import { normalizeVariants } from '@/domain/variants';
import type { WorkoutState } from '@/domain/workout';

/** Clé de variante d'une série (même règle que le domaine) : id si connu, sinon nom. */
export const variantKeyOf = (v: Variant): string => v.id ?? v.name;

/** La variante correspond à la clé d'une série (id, ou nom normalisé). */
export const isSameVariant = (v: Variant, key: string): boolean =>
  (v.id !== null && v.id === key) || normalizeVariantName(v.name) === normalizeVariantName(key);

/** Variantes affichables : celles de l'exercice, sinon la variante par défaut. */
export const variantsOf = (exercise: Exercise | undefined, exerciseId: string): Variant[] =>
  exercise && exercise.variants.length > 0 ? exercise.variants : normalizeVariants([], exerciseId);

/**
 * Signature des seules séries validées (+ en-tête de séance utile au compte rendu).
 * Les séries en cours de saisie y sont vidées : taper reps/kg ne la change pas.
 * `JSON.parse` de la signature redonne un `WorkoutState` équivalent pour `livePrKinds`.
 */
export function prSignature(state: WorkoutState): string {
  return JSON.stringify({
    ...state,
    // Chauffe et échauffement n'influent jamais sur les PR : hors signature.
    warmup: [],
    exercises: state.exercises.map((we) => ({
      ...we,
      // Énergie et remarque de séance n'influent pas non plus : taper une remarque ne recalcule rien.
      energy: null,
      note: '',
      warmupSets: [],
      series: we.series.map((s) =>
        s.validated
          ? { ...s, target: null }
          : { variantKey: '', reps: '', kg: '', rpe: 0, target: null, validated: false, validatedAt: null },
      ),
    })),
  });
}

/**
 * Badges PR en direct : `kinds[ex][serie]` = type de PR (prise de données comprise), `null` sinon.
 *
 * Calculés par le classement du compte rendu lui-même (ordre réel de validation, séries précédentes
 * de la séance, historique antérieur au début de séance) : le badge en direct et le compte rendu
 * concordent toujours. `history` ne contient pas encore cette séance (envoyée à « Terminer »).
 */
export function livePrKinds(state: WorkoutState, history: Performance[], exercises: Exercise[]): (PrKind | null)[][] {
  const { byExercise } = classifyWorkout(state, history, exercises);
  return state.exercises.map((we, ex) => {
    const row: (PrKind | null)[] = we.series.map(() => null);
    for (const s of byExercise.get(ex) ?? []) if (s.isPr) row[s.n - 1] = s.prKind ?? 'charge';
    return row;
  });
}
