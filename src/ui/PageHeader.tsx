import type { ReactNode } from 'react';
import { cx } from './cx';
import styles from './PageHeader.module.css';
import { IconButton } from './IconButton';

export interface PageHeaderProps {
  title: ReactNode;
  /** Affiche un bouton « Retour » à gauche. */
  onBack?: () => void;
  /** Actions à droite (IconButton, Button…). */
  actions?: ReactNode;
  /** Le titre n'est qu'une marque : pas de <h1> (l'écran fournit le sien). */
  decorative?: boolean;
  /** Titre long : taille réduite pour qu'il tienne en entier. */
  compact?: boolean;
  /** Petite ligne au-dessus du titre, dans la marge haute (date de l'accueil). */
  overline?: string;
}

/**
 * En-tête commun de tous les écrans : même marge haute, même hauteur de ligne et même taille de titre,
 * pour que les titres tombent à la même hauteur d'un onglet à l'autre.
 * La zone sûre du haut est déjà réservée par le body.
 */
export function PageHeader({ title, onBack, actions, decorative, compact, overline }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      {onBack && (
        <IconButton icon="back" label="Retour" onClick={onBack} className={styles.back} />
      )}
      <div className={styles.text}>
        {overline && <span className={styles.overline}>{overline}</span>}
        {decorative ? (
          <span className={cx(styles.title, compact && styles.compact)}>{title}</span>
        ) : (
          <h1 className={cx(styles.title, compact && styles.compact)}>{title}</h1>
        )}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}
