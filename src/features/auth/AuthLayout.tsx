import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '@/ui';
import { Brand, RecordBars } from './Brand';
import styles from './Auth.module.css';

export interface AuthLayoutProps {
  /** Petite ligne citron au-dessus du titre. */
  kicker: string;
  /** Titre : un `<em>` y passe en citron. */
  title: ReactNode;
  lead: string;
  /** Motif des barres de records sous le titre (connexion, inscription). */
  bars?: boolean;
  children: ReactNode;
  /** Liens sous la carte (changer de page, documentation). */
  footer?: ReactNode;
}

/** Gabarit des pages de compte : logo, accroche, carte de formulaire et liens. */
export function AuthLayout({ kicker, title, lead, bars = false, children, footer }: AuthLayoutProps) {
  return (
    <main className={styles.page}>
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.top}>
        <Brand />
        <Link to="/docs" className={styles.docLink}>
          <Icon name="book" size={18} />
          Guide
        </Link>
      </header>
      <section className={styles.hero}>
        <p className={styles.kicker}>{kicker}</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lead}>{lead}</p>
      </section>
      {bars && <RecordBars />}
      <div className={styles.card}>{children}</div>
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </main>
  );
}

/** Message d'erreur du formulaire, annoncé aux lecteurs d'écran. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className={styles.alert} role="alert">
      <Icon name="info" size={20} />
      <span>{message}</span>
    </p>
  );
}

/** Pied de page « Retour à la connexion » des étapes secondaires. */
export function BackToLogin() {
  return (
    <p>
      <Link to="/connexion" className={styles.link}>Retour à la connexion</Link>
    </p>
  );
}
