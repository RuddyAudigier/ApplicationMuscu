import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { AuthUser } from '@/data/ports';
import { useBackend } from '@/data/queries';
import { Splash } from './Splash';
import { clearUserData } from './userData';

type Status = 'loading' | 'signedIn' | 'signedOut';

interface Session {
  status: Status;
  user: AuthUser | null;
  /** Déconnexion : efface aussi le cache et les données locales du compte. */
  signOut: () => Promise<void>;
  /** Suppression définitive du compte ; nettoie l'appareil comme une déconnexion. */
  deleteAccount: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/**
 * Compte connecté et état de la session (fourni par `AuthProvider`).
 * Sans fournisseur (écran monté seul) : compte lu une fois dans le backend, sans suivi.
 */
export function useSession(): Session {
  const session = useContext(SessionContext);
  const { auth } = useBackend();
  if (session) return session;
  const known = auth.snapshot();
  return {
    status: known === undefined ? 'loading' : known ? 'signedIn' : 'signedOut',
    user: known ?? null,
    signOut: () => auth.signOut(),
    deleteAccount: () => auth.deleteAccount(),
  };
}

/**
 * Suit la session du backend. Changement de compte ou déconnexion : cache des requêtes vidé,
 * pour qu'aucune donnée d'un compte ne s'affiche dans un autre.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { auth } = useBackend();
  const client = useQueryClient();
  const [state, setState] = useState((): { status: Status; user: AuthUser | null } => {
    const known = auth.snapshot();
    return { status: known === undefined ? 'loading' : known ? 'signedIn' : 'signedOut', user: known ?? null };
  });
  const lastId = useRef<string | null>(state.user?.id ?? null);

  useEffect(() => {
    let alive = true;
    const apply = (user: AuthUser | null): void => {
      if (!alive) return;
      const id = user?.id ?? null;
      if (id !== lastId.current) client.clear();
      lastId.current = id;
      setState({ status: user ? 'signedIn' : 'signedOut', user });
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

  const signOut = useCallback(async () => {
    await auth.signOut();
    clearUserData();
    client.clear();
  }, [auth, client]);
  const deleteAccount = useCallback(async () => {
    await auth.deleteAccount();
    clearUserData();
    client.clear();
  }, [auth, client]);

  const value = useMemo(() => ({ ...state, signOut, deleteAccount }), [state, signOut, deleteAccount]);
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
