import type { AuthError, SupabaseClient } from '@supabase/supabase-js';
import { isNetworkMessage } from '../authErrors';
import { deleteNutritionFiles } from './nutrition.repo';
import { NetworkError, AuthFailure, type AuthErrorCode, type AuthRepo, type AuthUser } from '../ports';
import { storedUser, type StoredUser } from './storedUser';

/** Codes d'erreur Supabase Auth (`error.code`) → cause commune. */
const CODES: Record<string, AuthErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  email_not_confirmed: 'unconfirmed',
  user_already_exists: 'exists',
  email_exists: 'exists',
  weak_password: 'weak_password',
  same_password: 'same_password',
  email_address_invalid: 'invalid_email',
  signup_disabled: 'signup_disabled',
  over_email_send_rate_limit: 'rate_limit',
  over_request_rate_limit: 'rate_limit',
  session_not_found: 'session',
  otp_expired: 'bad_code',
};

/** Erreur Supabase → `AuthFailure` ; panne réseau reconnue (status 0 / fetch). */
function failure(error: AuthError): AuthFailure {
  const known = error.code ? CODES[error.code] : undefined;
  if (known) return new AuthFailure(known);
  if (!error.status || isNetworkMessage(error.message)) return new AuthFailure('network');
  return new AuthFailure('unknown', error.message);
}

function toUser(user: StoredUser): AuthUser {
  const name: unknown = user.user_metadata.name;
  return { id: user.id, email: user.email ?? '', name: typeof name === 'string' ? name : '' };
}

/**
 * Comptes Supabase (e-mail + mot de passe). Confirmation et mot de passe oublié par code à
 * 6 chiffres : les modèles d'e-mail Supabase doivent afficher `{{ .Token }}` (docs/MULTI_UTILISATEURS.md).
 */
export function createSupabaseAuth(client: SupabaseClient): AuthRepo {
  return {
    snapshot: () => undefined,
    async current() {
      // Hors ligne avec un jeton expiré : supabase-js insisterait 30 s avant de répondre « pas de session ».
      const known = navigator.onLine ? null : storedUser(client);
      if (known) return toUser(known);
      const { data } = await client.auth.getSession();
      const user = data.session?.user ?? storedUser(client);
      return user ? toUser(user) : null;
    },
    onChange(listener) {
      const timers = new Set<ReturnType<typeof setTimeout>>();
      const { data } = client.auth.onAuthStateChange((event, session) => {
        const user = session?.user ?? (event === 'SIGNED_OUT' ? null : storedUser(client));
        // Rappel synchrone de supabase-js : le travail de l'écran est différé hors du verrou d'auth.
        const timer = setTimeout(() => {
          timers.delete(timer);
          listener(user ? toUser(user) : null);
        }, 0);
        timers.add(timer);
      });
      return () => {
        data.subscription.unsubscribe();
        timers.forEach(clearTimeout);
      };
    },
    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw failure(error);
    },
    async signUp(name, email, password) {
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { name, privacy_accepted_at: new Date().toISOString() } },
      });
      if (error) throw failure(error);
      return { needsConfirmation: data.session === null };
    },
    async confirmSignUp(email, code) {
      const { error } = await client.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) throw failure(error);
    },
    async resendSignUpCode(email) {
      const { error } = await client.auth.resend({ type: 'signup', email });
      if (error) throw failure(error);
    },
    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw failure(error);
    },
    async sendPasswordReset(email) {
      const { error } = await client.auth.resetPasswordForEmail(email);
      if (error) throw failure(error);
    },
    async verifyRecoveryCode(email, code) {
      const { error } = await client.auth.verifyOtp({ email, token: code, type: 'recovery' });
      if (error) throw failure(error);
    },
    async updatePassword(password) {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw failure(error);
    },
    async deleteAccount() {
      // Les images d'abord (l'API Storage seule peut les supprimer) : en cas d'échec, le compte reste et on peut réessayer.
      const { data } = await client.auth.getSession();
      if (data.session) {
        try {
          await deleteNutritionFiles(client, data.session.user.id);
        } catch (e) {
          throw e instanceof NetworkError ? new AuthFailure('network') : new AuthFailure('unknown', e instanceof Error ? e.message : '');
        }
      }
      // Fonction SQL `delete_my_account` (scripts/sql/2026-12-18_suppression_compte.sql).
      const { error, status } = await client.rpc('delete_my_account');
      if (error) {
        if (error.code === 'PGRST202') throw new AuthFailure('not_installed', 'delete_my_account');
        if (status === 0 || isNetworkMessage(error.message)) throw new AuthFailure('network');
        throw new AuthFailure('unknown', error.message);
      }
      // Le compte n'existe plus côté serveur : seule la session locale reste à effacer.
      await client.auth.signOut({ scope: 'local' });
    },
  };
}
