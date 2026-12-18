import { useId, type ReactNode } from 'react';
import { Icon, type IconName } from '@/ui';
import styles from './SettingsScreen.module.css';

/** Groupe de lignes sous un titre discret (Entraînement, Records…). */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={styles.group}>
      <h2 id={id} className={styles.groupTitle}>{title}</h2>
      <ul className={styles.list}>{children}</ul>
    </section>
  );
}

export interface SettingsRowProps {
  icon: IconName;
  title: string;
  /** Valeur actuelle, lisible sans ouvrir le réglage. */
  value?: string;
  /** `warn` : quelque chose demande une action (lots en attente…) ; `on` : réglage actif ; `danger` : action destructive. */
  tone?: 'warn' | 'on' | 'danger';
  onClick: () => void;
}

/** Ligne de réglage : icône, titre, valeur actuelle et chevron ; ouvre son panneau. */
export function SettingsRow({ icon, title, value, tone, onClick }: SettingsRowProps) {
  return (
    <li>
      <button type="button" className={styles.rowButton} onClick={onClick}>
        <span className={styles.rowIcon} data-tone={tone} aria-hidden="true">
          <Icon name={icon} size={20} />
        </span>
        <span className={styles.rowText}>
          <span className={styles.rowTitle}>{title}</span>{' '}
          {value && <span className={styles.rowValue} data-tone={tone}>{value}</span>}
        </span>
        <Icon name="chevron" size={18} className={styles.chevron} />
      </button>
    </li>
  );
}
