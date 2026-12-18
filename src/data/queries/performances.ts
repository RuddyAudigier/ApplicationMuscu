import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { Id, Performance, PerformanceInput, PerformancePatch } from '../../domain/model';
import { buildHistoryIndex, type HistoryIndex } from '../../domain/records';
import { useBackend } from '../context';
import { enqueue, queueKeysFor } from '../offlineQueue';
import { NetworkError } from '../ports';
import { queryKeys } from './keys';
import { requireOnline } from './online';

/** Toutes les performances (séries enregistrées), les plus récentes d'abord. */
export function usePerformances(): UseQueryResult<Performance[]> {
  const { performances } = useBackend();
  return useQuery({ queryKey: queryKeys.performances, queryFn: () => performances.list() });
}

export interface AddPerformancesResult {
  /** Nombre de lignes réellement écrites (séries à 0 rep exclues, D7). */
  written: number;
  /** `true` : réseau indisponible, lot mis en file locale et rejoué plus tard (D8). */
  queued: boolean;
}

/** Seule une `NetworkError` met en file ; toute autre erreur est rejetée telle quelle. */
export function useAddPerformances(): UseMutationResult<AddPerformancesResult, Error, PerformanceInput[]> {
  const { performances, kind } = useBackend();
  const client = useQueryClient();
  return useMutation({
    // Jamais mise en pause hors ligne par TanStack : l'envoi doit échouer en `NetworkError`
    // pour que le lot parte dans la file locale (sinon « Terminer » tourne indéfiniment).
    networkMode: 'always',
    mutationFn: async (inputs: PerformanceInput[]): Promise<AddPerformancesResult> => {
      try {
        const { written } = await performances.add(inputs);
        return { written, queued: false };
      } catch (e) {
        if (!(e instanceof NetworkError)) throw e;
        enqueue(inputs, undefined, new Date(), queueKeysFor(kind));
        return { written: 0, queued: true };
      }
    },
    onSuccess: async ({ queued }) => {
      if (!queued) await client.invalidateQueries({ queryKey: queryKeys.performances });
    },
  });
}

const EMPTY: Performance[] = [];

/** Index d'historique pour la détection de PR, recalculé seulement quand les performances changent. */
export function useHistoryIndex(): HistoryIndex {
  const { data } = usePerformances();
  const perfs = data ?? EMPTY;
  return useMemo(() => buildHistoryIndex(perfs), [perfs]);
}

type PerformanceUpdate = { id: Id; patch: PerformancePatch }[];

/** Suppression de séries enregistrées (record faux) : en ligne seulement, puis relecture des performances. */
export function useRemovePerformances(): UseMutationResult<Performance[], Error, Id[]> {
  const { performances } = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: requireOnline(async (ids: Id[]) => {
      await performances.remove(ids);
      const fresh = await performances.list();
      client.setQueryData(queryKeys.performances, fresh);
      return fresh;
    }),
  });
}

/** Correction de séries enregistrées (compte rendu, records) : en ligne seulement, puis relecture des performances. */
export function useUpdatePerformances(): UseMutationResult<Performance[], Error, PerformanceUpdate> {
  const { performances } = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: requireOnline(async (patches: PerformanceUpdate) => {
      await performances.update(patches);
      const fresh = await performances.list();
      client.setQueryData(queryKeys.performances, fresh);
      return fresh;
    }),
  });
}
