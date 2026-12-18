import { useState, type SyntheticEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { DEMO_CODE } from '@/data/mock/auth.repo';
import { useBackend } from '@/data/queries';
import { Button, Field, PasswordField, useToast } from '@/ui';
import { AuthLayout, FormError } from './AuthLayout';
import { CodeField, codeError, ResendCode } from './CodeField';
import { PasswordStrength } from './PasswordStrength';
import { emailError, messageOf, passwordError } from './validation';
import styles from './Auth.module.css';

/**
 * Mot de passe oublié en deux étapes : e-mail, puis code à 6 chiffres + nouveau mot de passe.
 * Hors `PublicOnly` : la validation du code connecte le compte avant l'enregistrement du mot de passe,
 * l'écran ne doit pas être démonté entre les deux.
 */
export function ForgotPasswordScreen() {
  const { auth } = useBackend();
  const [email, setEmail] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const emailInvalid = emailError(email);

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (emailInvalid) return;
    setBusy(true);
    try {
      await auth.sendPasswordReset(email.trim());
      setSentTo(email.trim());
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) return <ResetStep email={sentTo} onChangeEmail={() => { setSentTo(null); }} />;

  return (
    <AuthLayout
      kicker="Mot de passe oublié"
      title={<>On t’envoie un <em>code</em>.</>}
      lead="Saisis l’e-mail de ton compte : tu recevras un code à 6 chiffres pour choisir un nouveau mot de passe."
      footer={
        <p>
          <Link to="/connexion" className={styles.link}>Retour à la connexion</Link>
        </p>
      }
    >
      <form className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        <Field
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          value={email}
          error={tried ? emailInvalid : undefined}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
        />
        <FormError message={error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon="mail" loading={busy}>
          Recevoir le code
        </Button>
      </form>
    </AuthLayout>
  );
}

/** Étape 2 : code reçu et nouveau mot de passe ; le compte est ensuite connecté et l'app s'ouvre. */
function ResetStep({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const { auth, kind } = useBackend();
  const navigate = useNavigate();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeInvalid = codeError(code);
  const passwordInvalid = passwordError(password);

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (codeInvalid || passwordInvalid) return;
    setBusy(true);
    try {
      await auth.resetPassword(email, code, password);
      toast.show('Mot de passe modifié.', 'success');
      void navigate('/', { replace: true });
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  const resend = async (): Promise<void> => {
    setError(null);
    try {
      await auth.sendPasswordReset(email);
    } catch (err) {
      setError(messageOf(err));
      throw err;
    }
  };

  return (
    <AuthLayout
      kicker="Mot de passe oublié"
      title={<>Nouveau <em>mot de passe</em>.</>}
      lead="Si un compte existe pour cette adresse, un code à 6 chiffres vient de partir. Il est valable 1 heure."
      footer={
        <p>
          <Link to="/connexion" className={styles.link}>Retour à la connexion</Link>
        </p>
      }
    >
      <form className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        <p className={styles.sentTo}>
          Envoyé à <strong>{email}</strong>. Rien reçu ? Regarde dans les spams.
        </p>
        {kind === 'mock' && (
          <p className={styles.demo}>
            Mode démo : le code est <strong>{DEMO_CODE}</strong>
          </p>
        )}
        <CodeField value={code} onChange={setCode} error={tried ? codeInvalid : undefined} />
        <PasswordField
          label="Nouveau mot de passe"
          autoComplete="new-password"
          hint="8 caractères minimum, avec au moins une lettre et un chiffre."
          value={password}
          error={tried ? passwordInvalid : undefined}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
        <PasswordStrength password={password} />
        <FormError message={error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon="check" loading={busy}>
          Enregistrer
        </Button>
        <ResendCode onResend={resend} />
        <button type="button" className={styles.textButton} onClick={onChangeEmail}>
          Changer d’adresse e-mail
        </button>
      </form>
    </AuthLayout>
  );
}
