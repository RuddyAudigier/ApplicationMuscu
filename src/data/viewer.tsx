import type { QueryClient } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import type { Id } from '../domain/model';
import type { CoachRepo } from './ports';

/** Écrans montés pour un coach qui regarde un de ses athlètes. */
export interface CoachViewer {
  athleteId: Id;
  athleteName: string;
  /** Préfixe des routes de l'espace athlète (`/coach/athletes/<id>`). */
  base: string;
}

const ViewerContext = createContext<CoachViewer | null>(null);

/** Partie coach du compte connecté : reste celle du coach même dans l'espace d'un athlète. */
interface CoachRoot { client: QueryClient; coach: CoachRepo }
const CoachRootContext = createContext<CoachRoot | null>(null);

/**
 * Espace d'un athlète vu par son coach : les écrans réutilisés passent en lecture seule et leurs
 * liens restent dans l'espace (`useAppPath`). `root` : cache et partie coach du compte du coach.
 */
export function ViewerProvider({ viewer, root, children }: { viewer: CoachViewer; root: CoachRoot; children: ReactNode }) {
  return (
    <CoachRootContext value={root}>
      <ViewerContext value={viewer}>{children}</ViewerContext>
    </CoachRootContext>
  );
}

/** Athlète regardé par le coach, `null` pour ses propres écrans. */
export function useViewer(): CoachViewer | null {
  return useContext(ViewerContext);
}

/** Cache et partie coach du compte connecté (hors espace athlète : `null`, les valeurs courantes servent). */
export function useCoachRoot(): CoachRoot | null {
  return useContext(CoachRootContext);
}

/** Chemin d'un écran dans l'espace courant : `/report` devient `/coach/athletes/<id>/report` chez le coach. */
export function useAppPath(): (path: string) => string {
  const viewer = useViewer();
  return (path) => {
    if (!viewer) return path;
    return path === '/' ? viewer.base : `${viewer.base}${path}`;
  };
}
