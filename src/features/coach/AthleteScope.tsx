import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useMemo, type ReactNode } from 'react';
import { Link, Outlet, useParams } from 'react-router';
import { BackendProvider, useBackend, useCoachLinks, ViewerProvider, type CoachViewer } from '@/data/queries';
import { type DoneSession } from '@/domain/sessions';
import { displayName, type CoachLink } from '@/domain/coach';
import { useSession } from '@/features/auth';
import { buttonClasses, EmptyState, ErrorNotice, Skeleton } from '@/ui';
import styles from './Coach.module.css';

/** Un cache par couple coach / athlète : les données d'un athlète ne se mêlent jamais à celles du coach. */
const clients = new Map<string, QueryClient>();
function athleteClient(key: string): QueryClient {
  let client = clients.get(key);
  if (!client) {
    // Passer d'une fiche à l'autre ne relit pas tout : les données restent fraîches une minute.
    client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    clients.set(key, client);
  }
  return client;
}

/** Oublie le cache d'un athlète (fin du lien). */
export function forgetAthlete(athleteId: string): void {
  for (const [key, client] of clients) {
    if (key.endsWith(`|${athleteId}`)) {
      client.clear();
      clients.delete(key);
    }
  }
}

export const athleteBase = (athleteId: string): string => `/coach/athletes/${encodeURIComponent(athleteId)}`;

/** Compte rendu d'une séance de l'athlète, dans son espace. */
export const reportPath = (athleteId: string, session: Pick<DoneSession, 'date' | 'sessionName'>): string =>
  `${athleteBase(athleteId)}/report?date=${session.date}&seance=${encodeURIComponent(session.sessionName)}`;

/**
 * Monte les écrans pour l'athlète d'un lien actif : backend filtré sur l'athlète (lecture, programme
 * modifiable), cache séparé, et contexte « coach » (écrans en lecture seule, liens dans son espace).
 */
export function AthleteProvider({ link, children }: { link: CoachLink & { athleteId: string }; children: ReactNode }) {
  const root = useBackend();
  const rootClient = useQueryClient();
  const { user } = useSession();
  const { athleteId } = link;
  const backend = useMemo(() => ({ ...root, ...root.coach.athlete(athleteId) }), [root, athleteId]);
  const client = athleteClient(`${user?.id ?? ''}|${athleteId}`);
  const name = displayName(link.athleteName, link.invitedEmail);
  const viewer = useMemo<CoachViewer>(() => ({ athleteId, athleteName: name, base: athleteBase(athleteId) }), [athleteId, name]);
  const coachRoot = useMemo(() => ({ client: rootClient, coach: root.coach }), [rootClient, root.coach]);
  return (
    <QueryClientProvider client={client}>
      <BackendProvider backend={backend}>
        <ViewerProvider viewer={viewer} root={coachRoot}>{children}</ViewerProvider>
      </BackendProvider>
    </QueryClientProvider>
  );
}

const hasAthlete = (l: CoachLink): l is CoachLink & { athleteId: string } => l.athleteId !== null;

/** Lien actif avec cet athlète, s'il existe encore. */
export function useActiveLink(athleteId: string | undefined) {
  const links = useCoachLinks();
  const link = links.data?.asCoach.find((l) => l.status === 'active' && l.athleteId === athleteId);
  return { links, link: link && hasAthlete(link) ? link : null };
}

/** `/coach/athletes/:athleteId/*` : espace d'un athlète ; un lien terminé coupe l'accès aussitôt. */
export function AthleteSpace() {
  const { athleteId } = useParams();
  const { links, link } = useActiveLink(athleteId);

  if (links.isPending) {
    return (
      <div className={styles.screen} aria-busy="true">
        <span className="visually-hidden">Chargement…</span>
        <Skeleton height={120} />
      </div>
    );
  }
  // Relecture en échec avec un lien déjà connu : l'espace reste ouvert, la saisie en cours aussi.
  if (!links.data) {
    return (
      <div className={styles.screen}>
        <ErrorNotice message="Impossible de vérifier le lien avec cet athlète. Vérifie ta connexion." onRetry={() => void links.refetch()} />
      </div>
    );
  }
  if (!link) {
    return (
      <div className={styles.screen}>
        <EmptyState
          icon="lock"
          title="Accès terminé"
          message="Tu ne coaches plus cet athlète, ou il n’a pas encore accepté ton invitation."
          action={<Link to="/coach" className={buttonClasses('accent')}>Espace coach</Link>}
        />
      </div>
    );
  }
  return (
    <AthleteProvider link={link}>
      <div className={styles.banner} role="note">
        <span>Espace de {displayName(link.athleteName, link.invitedEmail)} · coach</span>
        <Link to="/coach" className={styles.bannerLink}>Mes athlètes</Link>
      </div>
      <Outlet />
    </AthleteProvider>
  );
}
