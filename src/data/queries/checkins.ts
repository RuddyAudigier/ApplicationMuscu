import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import type { WeeklyCheckin } from '../../domain/checkin';
import { useBackend } from '../context';
import { queryKeys } from './keys';
import { onlineOnly, requireOnline } from './online';

/** Bilans de la semaine envoyés (du plus récent au plus ancien) ; chez le coach, ceux de l'athlète. */
export function useCheckins(): UseQueryResult<WeeklyCheckin[]> {
  const { checkins } = useBackend();
  return useQuery({ queryKey: queryKeys.checkins, queryFn: () => checkins.list() });
}

/** Envoie (ou renvoie) le bilan d'une semaine au coach. */
export function useSaveCheckin(): UseMutationResult<void, Error, WeeklyCheckin> {
  const { checkins } = useBackend();
  const client = useQueryClient();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline((c: WeeklyCheckin) => checkins.save(c)),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.checkins }),
  });
}
