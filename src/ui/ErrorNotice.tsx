import styles from './ErrorNotice.module.css';
import { Button } from './Button';
import { cx } from './cx';

export interface ErrorNoticeProps {
  message: string;
  onRetry: () => void;
  /** Cause technique, affichée en petit : permet de diagnostiquer depuis une capture d'écran. */
  error?: Error | null;
  className?: string;
}

/** Erreur de chargement honnête : carte rouge discrète + « Réessayer ». */
export function ErrorNotice({ message, onRetry, error, className }: ErrorNoticeProps) {
  return (
    <div className={cx(styles.notice, className)} role="alert">
      <p className={styles.text}>{message}</p>
      {error?.message && <p className={styles.detail}>Détail : {error.message}</p>}
      <Button variant="secondary" onClick={onRetry}>Réessayer</Button>
    </div>
  );
}
