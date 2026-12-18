import { useEffect, useState } from 'react';
import { Button, Field } from '@/ui';
import styles from './Auth.module.css';

/** Délai avant de pouvoir redemander un code (Supabase limite les envois). */
const RESEND_DELAY = 60;

/** Code reçu par e-mail : 6 chiffres (jusqu'à 8 si le projet Supabase est réglé ainsi). */
export const codeError = (code: string): string | undefined => (/^\d{6,8}$/.test(code) ? undefined : 'Code à 6 chiffres');

/** Champ du code : chiffres seuls, gros caractères espacés, remplissage auto du clavier Android. */
export function CodeField({ value, onChange, error }: { value: string; onChange: (code: string) => void; error?: string }) {
  return (
    <Field
      label="Code reçu par e-mail"
      className={styles.code}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={8}
      placeholder="••••••"
      value={value}
      error={error}
      onChange={(e) => {
        onChange(e.target.value.replace(/\D/g, ''));
      }}
    />
  );
}

/** Bouton « Renvoyer le code », bloqué une minute après chaque envoi (`justSent` : un code vient de partir). */
export function ResendCode({ onResend, justSent = true }: { onResend: () => Promise<void>; justSent?: boolean }) {
  const [wait, setWait] = useState(justSent ? RESEND_DELAY : 0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => {
      setWait((w) => w - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [wait]);

  const resend = async (): Promise<void> => {
    setBusy(true);
    try {
      await onResend();
      setWait(RESEND_DELAY);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="ghost" fullWidth disabled={wait > 0} loading={busy} onClick={() => void resend()}>
      {wait > 0 ? `Renvoyer le code (${String(wait)} s)` : 'Renvoyer le code'}
    </Button>
  );
}
