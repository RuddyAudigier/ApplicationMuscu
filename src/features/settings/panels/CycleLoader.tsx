import type { ReactNode } from 'react';
import { useCycleState } from '@/data/queries';
import type { CycleState } from '@/domain/model';
import { ErrorNotice, Skeleton } from '@/ui';

/**
 * Panneaux du cycle : contenu rendu une fois l'état réel lu (\`null\` = compte neuf, rien d'enregistré),
 * jamais sur des valeurs par défaut qui écraseraient l'état réel (durée prolongée…).
 */
export function CycleLoader({ height, children }: { height: number; children: (state: CycleState | null) => ReactNode }) {
  const query = useCycleState();
  if (query.isPending) return <Skeleton height={height} />;
  if (query.isError) {
    return (
      <ErrorNotice
        message="Le cycle n’a pas pu être chargé. Vérifie ta connexion puis réessaie."
        onRetry={() => { void query.refetch(); }}
      />
    );
  }
  return children(query.data);
}
