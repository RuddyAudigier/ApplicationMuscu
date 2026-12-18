import { useState, type SyntheticEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useBackend } from '@/data/queries';
import { Button, PasswordField, useToast } from '@/ui';
import { AuthLayout, FormError } from './AuthLayout';
import { PasswordStrength } from './PasswordStrength';
import { useSession } from './session';
import { Splash } from './Splash';
import { messageOf, passwordError } from './validation';
import styles from './Auth.module.css';

/** Changement de mot de passe d'un compte connecté (depuis les réglages) ; hors connexion, retour à la connexion. */
export function ResetPasswordScreen() {
  const { auth } = useBackend();
  const { status } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invalid = passwordError(password);

  if (status === 'loading') return <Splash />;
  if (status === 'signedOut') return <Navigate to="/connexion" replace />;

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (invalid) return;
    setBusy(true);
    try {
      await auth.updatePassword(password);
      toast.show('Mot de passe modifié.', 'success');
      void navigate('/', { replace: true });
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      kicker="Sécurité"
      title={<>Nouveau <em>mot de passe</em>.</>}
      lead="Choisis un mot de passe que tu n’utilises nulle part ailleurs."
      footer={
        <p>
          <Link to="/settings" className={styles.link}>Retour aux réglages</Link>
        </p>
      }
    >
      <form className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        <PasswordField
          label="Nouveau mot de passe"
          autoComplete="new-password"
          hint="8 caractères minimum, avec au moins une lettre et un chiffre."
          value={password}
          error={tried ? invalid : undefined}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
        <PasswordStrength password={password} />
        <FormError message={error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon="check" loading={busy}>
          Enregistrer
        </Button>
      </form>
    </AuthLayout>
  );
}
