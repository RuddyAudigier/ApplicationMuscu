import { AuthFailure } from '@/data/ports';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

export const emailError = (email: string): string | undefined =>
  EMAIL.test(email.trim()) ? undefined : 'Adresse e-mail invalide';

/** Règle affichée sous les champs « nouveau mot de passe », tirée des constantes ci-dessus. */
export const PASSWORD_HINT = `${String(MIN_PASSWORD)} caractères minimum, avec au moins une lettre et un chiffre.`;

/** Règle partagée inscription / nouveau mot de passe : 8 caractères, au moins une lettre et un chiffre. */
export function passwordError(password: string): string | undefined {
  if (password.length < MIN_PASSWORD) return `${String(MIN_PASSWORD)} caractères minimum`;
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return 'Au moins une lettre et un chiffre';
  return undefined;
}

/** Force affichée : 0 vide, 1 faible, 2 correct, 3 solide. */
export function passwordLevel(password: string): 0 | 1 | 2 | 3 {
  if (password === '') return 0;
  if (passwordError(password)) return 1;
  return password.length >= 12 || /[^a-z0-9]/i.test(password) ? 3 : 2;
}

/** Message d'une erreur levée par le compte ; repli générique. */
export const messageOf = (error: unknown): string =>
  error instanceof AuthFailure ? error.message : 'Action impossible pour le moment. Réessaie.';
