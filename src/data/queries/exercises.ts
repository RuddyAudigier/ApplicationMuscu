import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import type { Exercise, ExerciseDraft, Id } from '../../domain/model';
import { useBackend } from '../context';
import { queryKeys } from './keys';
import { onlineOnly, requireOnline } from './online';

/** Liste des exercices avec leurs variantes. */
export function useExercises(): UseQueryResult<Exercise[]> {
  const { exercises } = useBackend();
  return useQuery({ queryKey: queryKeys.exercises, queryFn: () => exercises.list() });
}

/** Crée un exercice (en ligne seulement) puis relit la liste. */
export function useCreateExercise(): UseMutationResult<Exercise, Error, ExerciseDraft> {
  const { exercises } = useBackend();
  const client = useQueryClient();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline((draft: ExerciseDraft) => exercises.create(draft)),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.exercises }),
  });
}

/** Bilan d'un ajout groupé : exercices créés, et l'erreur qui a arrêté l'ajout s'il y en a une. */
export interface CreateExercisesResult { created: Exercise[]; error: Error | null }

/**
 * Crée plusieurs exercices l'un après l'autre (base d'exercices) ; s'arrête à la première erreur
 * sans perdre ceux déjà créés. Hors ligne : échec immédiat, rien n'est créé. Liste relue une fois.
 */
export function useCreateExercises(): UseMutationResult<CreateExercisesResult, Error, ExerciseDraft[]> {
  const { exercises } = useBackend();
  const client = useQueryClient();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline(async (drafts: ExerciseDraft[]): Promise<CreateExercisesResult> => {
      const created: Exercise[] = [];
      for (const draft of drafts) {
        try {
          created.push(await exercises.create(draft));
        } catch (error) {
          return { created, error: error instanceof Error ? error : new Error(String(error)) };
        }
      }
      return { created, error: null };
    }),
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.exercises }),
  });
}

export interface UpdateExerciseVars { id: Id; draft: ExerciseDraft }

/**
 * Séances et performances embarquent le nom des exercices : elles sont rechargées aussi.
 * `exerciseId` : les mises à jour d'un même exercice passent l'une après l'autre (scope).
 */
export function useUpdateExercise(exerciseId?: Id): UseMutationResult<Exercise, Error, UpdateExerciseVars> {
  const { exercises } = useBackend();
  const client = useQueryClient();
  return useMutation({
    scope: exerciseId ? { id: `exercise:${exerciseId}` } : undefined,
    ...onlineOnly,
    mutationFn: requireOnline(({ id, draft }: UpdateExerciseVars) => exercises.update(id, draft)),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.exercises }),
      client.invalidateQueries({ queryKey: queryKeys.sessions }),
      client.invalidateQueries({ queryKey: queryKeys.performances }),
    ]),
  });
}

/** Supprime un exercice (en ligne seulement) puis relit la liste. */
export function useDeleteExercise(): UseMutationResult<void, Error, Id> {
  const { exercises } = useBackend();
  const client = useQueryClient();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline((id: Id) => exercises.remove(id)),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.exercises }),
      client.invalidateQueries({ queryKey: queryKeys.sessions }),
      client.invalidateQueries({ queryKey: queryKeys.performances }),
    ]),
  });
}
