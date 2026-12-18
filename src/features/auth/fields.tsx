import { DEMO_ACCOUNT, DEMO_CODE } from '@/data/mock/auth.repo';
import { useBackend } from '@/data/queries';
import { Field, PasswordField } from '@/ui';
import { PasswordStrength } from './PasswordStrength';
import { PASSWORD_HINT } from './validation';
import styles from './Auth.module.css';

interface ValueFieldProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/** Champ e-mail des pages de compte (clavier e-mail, pas de majuscule automatique). */
export function EmailField({ value, onChange, error }: ValueFieldProps) {
  return (
    <Field
      label="E-mail"
      type="email"
      inputMode="email"
      autoComplete="email"
      autoCapitalize="none"
      value={value}
      error={error}
      onChange={(e) => {
        onChange(e.target.value);
      }}
    />
  );
}

/** Nouveau mot de passe : règle affichée et jauge de force. */
export function NewPasswordField({ label = 'Mot de passe', value, onChange, error }: ValueFieldProps & { label?: string }) {
  return (
    <>
      <PasswordField
        label={label}
        autoComplete="new-password"
        hint={PASSWORD_HINT}
        value={value}
        error={error}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
      <PasswordStrength password={value} />
    </>
  );
}

/** Aide du mode démo (compte ou code fixes) ; rien avec un vrai backend. */
export function DemoHint({ show }: { show: 'account' | 'code' }) {
  const { kind } = useBackend();
  if (kind !== 'mock') return null;
  return (
    <p className={styles.demo}>
      Mode démo :{' '}
      {show === 'account' ? (
        <>
          <strong>{DEMO_ACCOUNT.email}</strong> / <strong>{DEMO_ACCOUNT.password}</strong>
        </>
      ) : (
        <>
          le code est <strong>{DEMO_CODE}</strong>
        </>
      )}
    </p>
  );
}
