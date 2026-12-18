import type { AuthError, SupabaseClient, User } from '@supabase/supabase-js';
import { AuthFailure, type AuthRepo, type AuthUser } from '../ports';

/** Messages par code d'erreur Supabase Auth (`error.code`). */
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  user_already_exists: 'Un compte existe déjà avec cet e-mail.',
  email_exists: 'Un compte existe déjà avec cet e-mail.',
  weak_password: 'Mot de passe trop faible : 8 caractères minimum, avec lettres et chiffres.',
  same_password: 'Choisis un mot de passe différent de l’ancien.',
  email_address_invalid: 'Adresse e-mail invalide.',
  signup_disabled: 'Les inscriptions sont fermées pour le moment.',
  over_email_send_rate_limit: 'Trop d’e-mails envoyés. Réessaie dans quelques minutes.',
  over_request_rate_limit: 'Trop de tentatives. Réessaie dans quelques minutes.',
  session_not_found: 'Session expirée : reconnecte-toi.',
  otp_expired: 'Code incorrect ou expiré. Vérifie-le ou demande un nouveau code.',
};

const UNCONFIRMED = 'Confirme d’abord ton adresse avec le code reçu par e-mail.';

/** Erreur Supabase → message affichable ; panne réseau reconnue (status 0 / fetch). */
function failure(error: AuthError): AuthFailure {
  if (error.code === 'email_not_confirmed') return new AuthFailure(UNCONFIRMED, 'unconfirmed');
  const known = error.code ? MESSAGES[error.code] : undefined;
  if (known) return new AuthFailure(known);
  if (!error.status || /fetch|network/i.test(error.message)) {
    return new AuthFailure('Pas de connexion internet. Vérifie ton réseau puis réessaie.');
  }
  return new AuthFailure(`Action impossible pour le moment (${error.message}).`);
}

function toUser(user: User): AuthUser {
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
      const { data } = await client.auth.getSession();
      return data.session ? toUser(data.session.user) : null;
    },
    onChange(listener) {
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        // Rappel synchrone de supabase-js : le travail de l'écran est différé hors du verrou d'auth.
        setTimeout(() => {
          listener(session ? toUser(session.user) : null);
        }, 0);
      });
      return () => {
        data.subscription.unsubscribe();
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
    async resetPassword(email, code, password) {
      const verified = await client.auth.verifyOtp({ email, token: code, type: 'recovery' });
      if (verified.error) throw failure(verified.error);
      const { error } = await client.auth.updateUser({ password });
      if (error) throw failure(error);
    },
    async updatePassword(password) {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw failure(error);
    },
    async deleteAccount() {
      // Fonction SQL `delete_my_account` (scripts/sql/2026-12-18_suppression_compte.sql).
      const { error } = await client.rpc('delete_my_account');
      if (error) {
        if (error.code === 'PGRST202') {
          throw new AuthFailure('Suppression indisponible : la fonction delete_my_account n’est pas encore installée dans Supabase.');
        }
        if (/fetch|network/i.test(error.message)) throw new AuthFailure('Pas de connexion internet. Vérifie ton réseau puis réessaie.');
        throw new AuthFailure(`Suppression impossible pour le moment (${error.message}).`);
      }
      // Le compte n'existe plus côté serveur : seule la session locale reste à effacer.
      await client.auth.signOut({ scope: 'local' });
    },
  };
}
