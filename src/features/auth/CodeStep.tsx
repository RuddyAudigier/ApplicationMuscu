import { useState, type ReactNode } from 'react';
import { Button, type IconName } from '@/ui';
import { AuthLayout, BackToLogin, FormError } from './AuthLayout';
import { CodeField, codeError, ResendCode } from './CodeField';
import { DemoHint } from './fields';
import { useAuthForm } from './useAuthForm';
import styles from './Auth.module.css';

export interface CodeStepProps {
  email: string;
  kicker: string;
  title: ReactNode;
  lead: string;
  submitLabel: string;
  submitIcon?: IconName;
  /** Un code vient de partir : le renvoi attend une minute. */
  justSent?: boolean;
  /** Champs en plus du code (nouveau mot de passe…), avec la fonction d'erreur visible après envoi. */
  extra?: (shown: (message: string | undefined) => string | undefined) => ReactNode;
  /** Vrai si les champs en plus sont invalides : l'envoi attend. */
  extraInvalid?: boolean;
  onSubmit: (code: string) => Promise<void>;
  onResend: () => Promise<void>;
  onChangeEmail: () => void;
}

/** Étape « code reçu par e-mail », commune à l'inscription et au mot de passe oublié. */
export function CodeStep({
  email,
  kicker,
  title,
  lead,
  submitLabel,
  submitIcon = 'check',
  justSent = true,
  extra,
  extraInvalid = false,
  onSubmit,
  onResend,
  onChangeEmail,
}: CodeStepProps) {
  const [code, setCode] = useState('');
  const form = useAuthForm();
  const invalid = codeError(code);

  const resend = async (): Promise<void> => {
    form.fail(null);
    try {
      await onResend();
    } catch (err) {
      form.fail(err);
      throw err;
    }
  };

  return (
    <AuthLayout kicker={kicker} title={title} lead={lead} footer={<BackToLogin />}>
      <form className={styles.form} noValidate onSubmit={(e) => void form.submit(!!invalid || extraInvalid, () => onSubmit(code))(e)}>
        <p className={styles.sentTo}>
          Envoyé à <strong>{email}</strong>. Rien reçu ? Regarde dans les spams.
        </p>
        <DemoHint show="code" />
        <CodeField value={code} onChange={setCode} error={form.shown(invalid)} />
        {extra?.(form.shown)}
        <FormError message={form.error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon={submitIcon} loading={form.busy}>
          {submitLabel}
        </Button>
        <ResendCode onResend={resend} justSent={justSent} />
        <button type="button" className={styles.textButton} onClick={onChangeEmail}>
          Changer d’adresse e-mail
        </button>
      </form>
    </AuthLayout>
  );
}
