import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Brand } from '@/features/auth';
import { IconButton } from '@/ui';
import styles from './Docs.module.css';

interface DocsLayoutProps {
  kicker: string;
  title: ReactNode;
  lead: ReactNode;
  /** Ouvert directement (sans historique) : page où revenir. */
  fallback: string;
  /** Action à droite de la barre (inscription…). */
  action?: ReactNode;
  /** Contenu ajouté sous l'introduction (chiffres clés…). */
  heroExtra?: ReactNode;
  children: ReactNode;
}

/** Cadre des pages publiques (guide, confidentialité) : barre retour + marque, introduction, contenu. */
export function DocsLayout({ kicker, title, lead, fallback, action, heroExtra, children }: DocsLayoutProps) {
  const navigate = useNavigate();
  return (
    <div className={styles.page}>
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.top}>
        <IconButton
          icon="back"
          label="Retour"
          variant="surface"
          onClick={() => {
            if (window.history.length > 1) void navigate(-1);
            else void navigate(fallback);
          }}
        />
        <Brand />
        {action}
      </header>
      <header className={styles.hero}>
        <p className={styles.kicker}>{kicker}</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lead}>{lead}</p>
        {heroExtra}
      </header>
      {children}
    </div>
  );
}
