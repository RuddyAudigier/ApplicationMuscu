import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import type { Id, IsoDate } from '../../domain/model';
import type { NutritionCapture } from '../../domain/nutrition';
import { useBackend } from '../context';
import { queryKeys } from './keys';
import { onlineOnly, requireOnline } from './online';

/** Captures nutrition des jours `from` à `to` compris ; chez le coach, celles de l'athlète. */
export function useCaptures(from: IsoDate, to: IsoDate, enabled = true): UseQueryResult<NutritionCapture[]> {
  const { nutrition } = useBackend();
  return useQuery({
    queryKey: [...queryKeys.nutrition, from, to],
    queryFn: () => nutrition.list(from, to),
    enabled,
    // Plage élargie (jours précédents) : l'écran garde ses images pendant la lecture.
    placeholderData: (previous) => previous,
  });
}

export interface AddCapturesVars { day: IsoDate; images: Blob[] }

/** Ajoute des images à un jour, l'une après l'autre ; celles déjà parties restent si la suite échoue. */
export function useAddCaptures(): UseMutationResult<void, Error, AddCapturesVars> {
  const { nutrition } = useBackend();
  const client = useQueryClient();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline(async ({ day, images }: AddCapturesVars) => {
      for (const image of images) await nutrition.add(day, image);
    }),
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.nutrition }),
  });
}

export function useRemoveCapture(): UseMutationResult<void, Error, Id> {
  const { nutrition } = useBackend();
  const client = useQueryClient();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline((id: Id) => nutrition.remove(id)),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.nutrition }),
  });
}
