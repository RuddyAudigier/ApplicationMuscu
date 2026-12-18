import { passwordLevel } from './validation';
import styles from './Auth.module.css';

const LABELS = ['', 'Faible', 'Correct', 'Solide'] as const;

/** Jauge de force du mot de passe (3 segments), annoncée en texte. */
export function PasswordStrength({ password }: { password: string }) {
  const level = passwordLevel(password);
  if (level === 0) return null;
  return (
    <div className={styles.strength} data-level={level}>
      <span className={styles.segments} aria-hidden="true">
        <span className={styles.segment} />
        <span className={styles.segment} />
        <span className={styles.segment} />
      </span>
      <span aria-live="polite">Mot de passe : {LABELS[level]}</span>
    </div>
  );
}
