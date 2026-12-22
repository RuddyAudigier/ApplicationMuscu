/** Causes d'échec de compte, communes à tous les backends (Supabase, démo locale). */
export type AuthErrorCode =
  | 'invalid_credentials'
  | 'unconfirmed'
  | 'exists'
  | 'weak_password'
  | 'same_password'
  | 'invalid_email'
  | 'signup_disabled'
  | 'rate_limit'
  | 'bad_code'
  | 'session'
  | 'network'
  | 'not_installed'
  | 'unknown';

/** Texte affiché pour chaque cause : un seul jeu de messages, les backends ne donnent que le code. */
const MESSAGES: Record<AuthErrorCode, string> = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  unconfirmed: 'Confirme d’abord ton adresse avec le code reçu par e-mail.',
  exists: 'Un compte existe déjà avec cet e-mail.',
  weak_password: 'Mot de passe trop faible : 8 caractères minimum, avec lettres et chiffres.',
  same_password: 'Choisis un mot de passe différent de l’ancien.',
  invalid_email: 'Adresse e-mail invalide.',
  signup_disabled: 'Les inscriptions sont fermées pour le moment.',
  rate_limit: 'Trop de tentatives. Réessaie dans quelques minutes.',
  bad_code: 'Code incorrect ou expiré. Vérifie-le ou demande un nouveau code.',
  session: 'Session expirée : reconnecte-toi.',
  network: 'Pas de connexion internet. Vérifie ton réseau puis réessaie.',
  not_installed: 'Fonction pas encore installée dans Supabase (voir scripts/sql).',
  unknown: 'Action impossible pour le moment.',
};

/**
 * Échec de connexion, d'inscription ou de mot de passe : \`code\` pour décider (ex. proposer la
 * saisie du code si \`unconfirmed\`), \`message\` déjà traduit pour l'écran. \`detail\` complète un
 * échec inconnu (message brut du serveur).
 */
export class AuthFailure extends Error {
  override name = 'AuthFailure';
  readonly code: AuthErrorCode;
  constructor(code: AuthErrorCode, detail?: string) {
    super(detail ? `${MESSAGES[code].replace(/\.$/, '')} (${detail}).` : MESSAGES[code]);
    this.code = code;
  }
}

/** Panne réseau reconnue dans un message d'erreur (« Failed to fetch », « NetworkError… », « Load failed » de Safari). */
export const isNetworkMessage = (message: string): boolean => /fetch|network|load failed/i.test(message);
