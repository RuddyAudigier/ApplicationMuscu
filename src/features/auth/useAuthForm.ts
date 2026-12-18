import { useState, type SyntheticEvent } from 'react';
import { messageOf } from './validation';

/**
 * État commun des formulaires de compte : essai (erreurs de champ visibles après le premier envoi),
 * envoi en cours et dernier échec. \`submit(invalid, action)\` donne le gestionnaire du formulaire.
 */
export function useAuthForm() {
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  const submit = (invalid: boolean, action: () => Promise<void>) => async (event: SyntheticEvent): Promise<void> => {
    event.preventDefault();
    setTried(true);
    setFailure(null);
    if (invalid) return;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setFailure(err);
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,
    /** Échec brut (ex. tester \`AuthFailure.code\`). */
    failure,
    /** Message de l'échec, prêt pour \`FormError\`. */
    error: failure === null ? null : messageOf(failure),
    /** Affiche un échec survenu hors envoi (renvoi de code…). */
    fail: setFailure,
    /** Erreur de champ, visible seulement après un premier envoi. */
    shown: (message: string | undefined): string | undefined => (tried ? message : undefined),
    submit,
  };
}
