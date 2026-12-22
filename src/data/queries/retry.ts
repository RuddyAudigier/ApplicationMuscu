interface Retryable { isError: boolean; refetch: () => Promise<unknown> }

/** Bouton « Réessayer » : relance seulement les requêtes en erreur. */
export const retryFailed = (...queries: Retryable[]) => (): void => {
  for (const q of queries) if (q.isError) void q.refetch();
};
