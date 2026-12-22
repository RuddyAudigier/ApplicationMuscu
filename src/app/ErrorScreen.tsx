import { isRouteErrorResponse } from 'react-router';
import styles from './ErrorScreen.module.css';

/** Cause lisible par l'utilisateur ; `null` : erreur imprévue, rien d'utile à dire. */
function causeOf(error: unknown): string | null {
  const message = error instanceof Error ? error.message : '';
  if (message.startsWith('Configuration Supabase manquante')) {
    return 'Configuration du site incomplète : les variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY manquent à la construction.';
  }
  if (/dynamically imported module|module script/i.test(message)) return 'Une nouvelle version est disponible : recharge la page.';
  return null;
}

/** Écran de secours unique (erreur de rendu ou de route). Sans donnée ni routeur requis : il s'affiche même si l'app est cassée. */
export function ErrorScreen({ error }: { error: unknown }) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  const cause = missing ? 'Ce lien ne mène à aucun écran de l’application.' : causeOf(error);
  return (
    <div role="alert" className={styles.screen}>
      <h1 className={styles.title}>{missing ? 'Page introuvable' : 'Une erreur est survenue'}</h1>
      <p className={styles.text}>{cause ?? 'Tes données enregistrées ne sont pas touchées. Recharge la page pour continuer.'}</p>
      <button type="button" className={styles.primary} onClick={() => { window.location.reload(); }}>Recharger</button>
      <a className={styles.link} href="/">Retour à l’accueil</a>
    </div>
  );
}
