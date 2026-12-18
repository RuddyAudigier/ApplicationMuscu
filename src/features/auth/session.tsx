import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { AccountPort, AuthUser, SessionPort } from '@/data/ports';
import { useBackend } from '@/data/queries';
import { Splash } from './Splash';
import { claimLocalData, releaseLocalData } from './userData';

type Status = 'loading' | 'signedIn' | 'signedOut';

interface SessionState {
  status: Status;
  user: AuthUser | null;
}

interface Session extends SessionState {
  /** Déconnexion ; le cache et les données locales sont nettoyés par `AuthProvider` au changement de compte. */
  signOut: () => Promise<void>;
  /** Suppression définitive du compte, nettoyée comme une déconnexion. */
  deleteAccount: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/** État connu sans attente (`snapshot`) : `undefined` = encore à lire. */
function fromSnapshot(known: AuthUser | null | undefined): SessionState {
  return { status: known === undefined ? 'loading' : known ? 'signedIn' : 'signedOut', user: known ?? null };
}

const sameUser = (a: AuthUser | null, b: AuthUser | null): boolean =>
  a === b || (!!a && !!b && a.id === b.id && a.email === b.email && a.name === b.name);

/**
 * Compte connecté et état de la session (fourni par `AuthProvider`).
 * Sans fournisseur (écran monté seul) : compte lu une fois dans le backend, sans suivi.
 */
export function useSession(): Session {
  const session = useContext(SessionContext);
  const auth: SessionPort & AccountPort = useBackend().auth;
  if (session) return session;
  return { ...fromSnapshot(auth.snapshot()), signOut: () => auth.signOut(), deleteAccount: () => auth.deleteAccount() };
}

/**
 * Suit la session du backend. Changement de compte, déconnexion ou session expirée : cache des
 * requêtes et données locales du compte effacés, pour qu'aucune donnée d'un compte ne s'affiche
 * dans un autre. Un seul endroit, quel que soit ce qui a mis fin à la session.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const auth: SessionPort & AccountPort = useBackend().auth;
  const client = useQueryClient();
  const [state, setState] = useState(() => fromSnapshot(auth.snapshot()));
  const lastId = useRef<string | null>(state.user?.id ?? null);

  useEffect(() => {
    let alive = true;
    const apply = (user: AuthUser | null): void => {
      if (!alive) return;
      const id = user?.id ?? null;
      if (id !== lastId.current) client.clear();
      if (user) claimLocalData(user.id);
      else if (lastId.current !== null) releaseLocalData();
      lastId.current = id;
      const status: Status = user ? 'signedIn' : 'signedOut';
      // Même compte (renouvellement du jeton…) : pas de nouveau rendu des écrans abonnés.
      setState((prev) => (prev.status === status && sameUser(prev.user, user) ? prev : { status, user }));
    };
    const stop = auth.onChange(apply);
    void auth.current().then(
      (user) => {
        apply(user);
      },
      () => {
        apply(null);
      },
    );
    return () => {
      alive = false;
      stop();
    };
  }, [auth, client]);

  const value = useMemo(
    () => ({ ...state, signOut: () => auth.signOut(), deleteAccount: () => auth.deleteAccount() }),
    [state, auth],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}

/** Écrans de l'app : connexion obligatoire ; la page demandée est rouverte après connexion. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status === 'signedOut') return <Navigate to="/connexion" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

/** Pages de connexion et d'inscription : un compte déjà connecté va directement à l'app. */
export function PublicOnly({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status === 'signedIn') {
    const from = (location.state as { from?: unknown } | null)?.from;
    return <Navigate to={typeof from === 'string' && from.startsWith('/') ? from : '/'} replace />;
  }
  return children;
}
