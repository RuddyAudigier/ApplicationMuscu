import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AuthFailure, type SessionPort } from '@/data/ports';
import { useBackend } from '@/data/queries';
import { Button, cx, PasswordField } from '@/ui';
import { AuthLayout, FormError } from './AuthLayout';
import { DemoHint, EmailField } from './fields';
import { useAuthForm } from './useAuthForm';
import { emailError } from './validation';
import styles from './Auth.module.css';

/** Connexion par e-mail et mot de passe ; la redirection suit la session (`PublicOnly`). */
export function LoginScreen() {
  const auth: SessionPort = useBackend().auth;
  const navigate = useNavigate();
  const form = useAuthForm();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const emailInvalid = emailError(email);
  const passwordMissing = password === '' ? 'Mot de passe requis' : undefined;
  /** Compte pas encore confirmé : proposer la saisie du code. */
  const unconfirmed = form.failure instanceof AuthFailure && form.failure.code === 'unconfirmed';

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
      <form
        className={styles.form}
        noValidate
        onSubmit={(e) => void form.submit(!!emailInvalid || !!passwordMissing, () => auth.signIn(email.trim(), password))(e)}
      >
        <DemoHint show="account" />
        <EmailField value={email} onChange={setEmail} error={form.shown(emailInvalid)} />
        <PasswordField
          label="Mot de passe"
          autoComplete="current-password"
          value={password}
          error={form.shown(passwordMissing)}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
        <Link to="/mot-de-passe-oublie" className={cx(styles.link, styles.forgot)}>Mot de passe oublié ?</Link>
        <FormError message={form.error} />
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
        <Button type="submit" variant="accent" size="lg" fullWidth icon="arrow" loading={form.busy}>
          Se connecter
        </Button>
      </form>
    </AuthLayout>
  );
}
