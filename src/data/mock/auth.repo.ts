import { AuthFailure, type AuthRepo, type AuthUser } from '../ports';

const KEY = 'mock_auth_v1';
/** Compte de démonstration, connecté au premier lancement du mode démo. */
export const DEMO_ACCOUNT = { email: 'demo@mymuscle.app', password: 'demo1234', name: 'Athlète démo' };
/** Code « reçu par e-mail » en démo (aucun e-mail n'est envoyé). */
export const DEMO_CODE = '123456';

/** `pending` : inscription pas encore confirmée par le code. */
interface Account { id: string; name: string; password: string; pending?: boolean }
interface State { accounts: Record<string, Account>; current: string | null }

const initial = (): State => ({
  accounts: { [DEMO_ACCOUNT.email]: { id: 'demo-user', name: DEMO_ACCOUNT.name, password: DEMO_ACCOUNT.password } },
  current: DEMO_ACCOUNT.email,
});

const WRONG_CODE = 'Code incorrect ou expiré. Vérifie-le ou demande un nouveau code.';

/** Comptes de la démo locale (localStorage) : mêmes écrans et mêmes erreurs que Supabase, code fixe sans e-mail. */
export function createMockAuth(storage: Storage): AuthRepo {
  const listeners = new Set<(user: AuthUser | null) => void>();
  const read = (): State => {
    try {
      const parsed = JSON.parse(storage.getItem(KEY) ?? 'null') as State | null;
      return parsed && typeof parsed.accounts === 'object' ? parsed : initial();
    } catch {
      return initial();
    }
  };
  const userOf = (state: State): AuthUser | null => {
    const account = state.current ? state.accounts[state.current] : undefined;
    return account && state.current ? { id: account.id, email: state.current, name: account.name } : null;
  };
  const write = (state: State): void => {
    storage.setItem(KEY, JSON.stringify(state));
    const user = userOf(state);
    listeners.forEach((l) => {
      l(user);
    });
  };
  const key = (email: string): string => email.trim().toLowerCase();

  return {
    snapshot: () => userOf(read()),
    current: () => Promise.resolve(userOf(read())),
    onChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    signIn(email, password) {
      const state = read();
      const account = state.accounts[key(email)];
      if (account?.password !== password) return Promise.reject(new AuthFailure('E-mail ou mot de passe incorrect.'));
      if (account.pending) {
        return Promise.reject(new AuthFailure('Confirme d’abord ton adresse avec le code reçu par e-mail.', 'unconfirmed'));
      }
      write({ ...state, current: key(email) });
      return Promise.resolve();
    },
    signUp(name, email, password) {
      const state = read();
      if (state.accounts[key(email)]) return Promise.reject(new AuthFailure('Un compte existe déjà avec cet e-mail.'));
      const account = { id: `user-${String(Date.now())}`, name, password, pending: true };
      write({ ...state, accounts: { ...state.accounts, [key(email)]: account } });
      return Promise.resolve({ needsConfirmation: true });
    },
    confirmSignUp(email, code) {
      const state = read();
      const account = state.accounts[key(email)];
      if (!account || code !== DEMO_CODE) return Promise.reject(new AuthFailure(WRONG_CODE));
      write({ accounts: { ...state.accounts, [key(email)]: { ...account, pending: false } }, current: key(email) });
      return Promise.resolve();
    },
    resendSignUpCode: () => Promise.resolve(),
    signOut() {
      write({ ...read(), current: null });
      return Promise.resolve();
    },
    sendPasswordReset: () => Promise.resolve(),
    resetPassword(email, code, password) {
      const state = read();
      const account = state.accounts[key(email)];
      if (!account || code !== DEMO_CODE) return Promise.reject(new AuthFailure(WRONG_CODE));
      write({ accounts: { ...state.accounts, [key(email)]: { ...account, password, pending: false } }, current: key(email) });
      return Promise.resolve();
    },
    deleteAccount() {
      const state = read();
      if (!state.current) return Promise.reject(new AuthFailure('Session expirée : reconnecte-toi.'));
      const accounts = Object.fromEntries(Object.entries(state.accounts).filter(([email]) => email !== state.current));
      write({ accounts, current: null });
      return Promise.resolve();
    },
    updatePassword(password) {
      const state = read();
      const account = state.current ? state.accounts[state.current] : undefined;
      if (!account || !state.current) return Promise.reject(new AuthFailure('Session expirée : reconnecte-toi.'));
      write({ ...state, accounts: { ...state.accounts, [state.current]: { ...account, password } } });
      return Promise.resolve();
    },
  };
}
