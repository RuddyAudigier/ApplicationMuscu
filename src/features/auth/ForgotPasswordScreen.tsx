import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { PasswordPort } from '@/data/ports';
import { useBackend } from '@/data/queries';
import { Button, useToast } from '@/ui';
import { AuthLayout, BackToLogin, FormError } from './AuthLayout';
import { CodeStep } from './CodeStep';
import { EmailField, NewPasswordField } from './fields';
import { useAuthForm } from './useAuthForm';
import { emailError, passwordError } from './validation';
import styles from './Auth.module.css';

/**
 * Mot de passe oublié en deux étapes : e-mail, puis code à 6 chiffres + nouveau mot de passe.
 * Hors `PublicOnly` : la validation du code connecte le compte avant l'enregistrement du mot de passe,
 * l'écran ne doit pas être démonté entre les deux.
 */
export function ForgotPasswordScreen() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  if (sentTo) return <ResetStep email={sentTo} onChangeEmail={() => { setSentTo(null); }} />;
  return <EmailStep onSent={setSentTo} />;
}

/** Étape 1 : adresse du compte ; même réponse que le compte existe ou non. */
function EmailStep({ onSent }: { onSent: (email: string) => void }) {
  const auth: PasswordPort = useBackend().auth;
  const form = useAuthForm();
  const [email, setEmail] = useState('');
  const invalid = emailError(email);

  const send = async (): Promise<void> => {
    await auth.sendPasswordReset(email.trim());
    onSent(email.trim());
  };

  return (
    <AuthLayout
      kicker="Mot de passe oublié"
      title={<>On t’envoie un <em>code</em>.</>}
      lead="Saisis l’e-mail de ton compte : tu recevras un code à 6 chiffres pour choisir un nouveau mot de passe."
      footer={<BackToLogin />}
    >
      <form className={styles.form} noValidate onSubmit={(e) => void form.submit(!!invalid, send)(e)}>
        <EmailField value={email} onChange={setEmail} error={form.shown(invalid)} />
        <FormError message={form.error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon="mail" loading={form.busy}>
          Recevoir le code
        </Button>
      </form>
    </AuthLayout>
  );
}

/** Étape 2 : code reçu et nouveau mot de passe ; le compte est ensuite connecté et l'app s'ouvre. */
function ResetStep({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const auth: PasswordPort = useBackend().auth;
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const invalid = passwordError(password);
  // Code déjà consommé (compte connecté) si l'enregistrement du mot de passe a échoué : on ne le revérifie pas.
  const verified = useRef(false);

  const reset = async (code: string): Promise<void> => {
    if (!verified.current) {
      await auth.verifyRecoveryCode(email, code);
      verified.current = true;
    }
    await auth.updatePassword(password);
    toast.show('Mot de passe modifié.', 'success');
    void navigate('/', { replace: true });
  };

  return (
    <CodeStep
      email={email}
      kicker="Mot de passe oublié"
      title={<>Nouveau <em>mot de passe</em>.</>}
      lead="Si un compte existe pour cette adresse, un code à 6 chiffres vient de partir. Il est valable 1 heure."
      submitLabel="Enregistrer"
      extra={(shown) => (
        <NewPasswordField label="Nouveau mot de passe" value={password} onChange={setPassword} error={shown(invalid)} />
      )}
      extraInvalid={!!invalid}
      onSubmit={reset}
      onResend={() => auth.sendPasswordReset(email)}
      onChangeEmail={onChangeEmail}
    />
  );
}
