import { useState, type SyntheticEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { AuthFailure } from '@/data/ports';
import { useBackend } from '@/data/queries';
import { DEMO_ACCOUNT } from '@/data/mock/auth.repo';
import { Button, cx, Field, PasswordField } from '@/ui';
import { AuthLayout, FormError } from './AuthLayout';
import { emailError, messageOf } from './validation';
import styles from './Auth.module.css';

/** Connexion par e-mail et mot de passe ; la redirection suit la session (`PublicOnly`). */
export function LoginScreen() {
  const { auth, kind } = useBackend();
  const navigate = useNavigate();
  /** Compte pas encore confirmé : proposer la saisie du code. */
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailInvalid = emailError(email);
  const passwordMissing = password === '' ? 'Mot de passe requis' : undefined;

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setTried(true);
    setError(null);
    setUnconfirmed(false);
    if (emailInvalid || passwordMissing) return;
    setBusy(true);
    try {
      await auth.signIn(email.trim(), password);
    } catch (err) {
      setError(messageOf(err));
      setUnconfirmed(err instanceof AuthFailure && err.reason === 'unconfirmed');
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      kicker="Bon retour"
      title={<>Chaque série <em>compte</em>.</>}
      lead="Connecte-toi pour retrouver ton programme, tes records et tes bilans."
      bars
      footer={
        <p>
          Pas encore de compte ?{' '}
          <Link to="/inscription" className={styles.link}>Créer un compte</Link>
        </p>
      }
    >
      <form className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        {kind === 'mock' && (
          <p className={styles.demo}>
            Mode démo : <strong>{DEMO_ACCOUNT.email}</strong> / <strong>{DEMO_ACCOUNT.password}</strong>
          </p>
        )}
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
        <PasswordField
          label="Mot de passe"
          autoComplete="current-password"
          value={password}
          error={tried ? passwordMissing : undefined}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
        <Link to="/mot-de-passe-oublie" className={cx(styles.link, styles.forgot)}>Mot de passe oublié ?</Link>
        <FormError message={error} />
        {unconfirmed && (
          <Button
            variant="secondary"
            fullWidth
            icon="mail"
            onClick={() => { void navigate('/inscription', { state: { verify: email.trim() } }); }}
          >
            Saisir mon code
          </Button>
        )}
        <Button type="submit" variant="accent" size="lg" fullWidth icon="arrow" loading={busy}>
          Se connecter
        </Button>
      </form>
    </AuthLayout>
  );
}
