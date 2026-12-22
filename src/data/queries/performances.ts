import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { Id, Performance, PerformanceInput, PerformancePatch } from '../../domain/model';
import { buildHistoryIndex, type HistoryIndex } from '../../domain/records';
import { useBackend } from '../context';
import { enqueue, flush, queueKeysFor } from '../offlineQueue';
import { NetworkError, type PerformancesRepo } from '../ports';
import { queryKeys } from './keys';
import { onlineOnly, requireOnline } from './online';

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
      if (queued) return;
      // Le réseau répond : les lots restés en file partent aussi, sans attendre un retour en ligne.
      void flush(performances, undefined, queueKeysFor(kind)).then(({ sent }) => {
        if (sent > 0) void client.invalidateQueries({ queryKey: queryKeys.performances });
      }, (e: unknown) => {
        console.error('[offline] Synchronisation de la file impossible :', e);
      });
      await client.invalidateQueries({ queryKey: queryKeys.performances });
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

/**
 * Écriture en ligne seulement, puis relecture. Si la relecture échoue alors que l'écriture a réussi,
 * le changement est appliqué au cache : l'écran n'annonce pas un échec qui n'a pas eu lieu.
 */
function useRewrite<V>(
  write: (repo: PerformancesRepo, vars: V) => Promise<void>,
  apply: (cached: Performance[], vars: V) => Performance[],
): UseMutationResult<Performance[], Error, V> {
  const { performances } = useBackend();
  const client = useQueryClient();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline(async (vars: V) => {
      await write(performances, vars);
      // Une lecture lancée avant l'écriture ne doit pas remettre les anciennes valeurs.
      await client.cancelQueries({ queryKey: queryKeys.performances });
      const fresh = await performances.list().catch((e: unknown) => {
        const cached = client.getQueryData<Performance[]>(queryKeys.performances);
        if (!cached) throw e;
        return apply(cached, vars);
      });
      client.setQueryData(queryKeys.performances, fresh);
      return fresh;
    }),
    // Échec partiel possible (plusieurs lignes) : l'écran relit ce qui est réellement enregistré.
    onError: () => { void client.invalidateQueries({ queryKey: queryKeys.performances }); },
  });
}

/** Suppression de séries enregistrées (record faux). */
export const useRemovePerformances = (): UseMutationResult<Performance[], Error, Id[]> =>
  useRewrite<Id[]>((repo, ids) => repo.remove(ids), (cached, ids) => cached.filter((p) => !ids.includes(p.id)));

/** Correction de séries enregistrées (compte rendu, records). */
export const useUpdatePerformances = (): UseMutationResult<Performance[], Error, PerformanceUpdate> =>
  useRewrite<PerformanceUpdate>(
    (repo, patches) => repo.update(patches),
    (cached, patches) => {
      const byId = new Map(patches.map((p) => [p.id, p.patch]));
      return cached.map((p) => ({ ...p, ...byId.get(p.id) }));
    },
  );
