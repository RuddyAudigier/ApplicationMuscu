import { Brand } from './Brand';
import styles from './Auth.module.css';

/** Écran d'attente pendant la lecture de la session. */
export function Splash() {
  return (
    <div className={styles.splash} role="status" aria-live="polite">
      <Brand size="lg" />
      <span className="visually-hidden">Chargement de ta session…</span>
      <span className={styles.splashBar} aria-hidden="true" />
    </div>
  );
}
