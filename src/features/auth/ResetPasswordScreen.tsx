import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { PasswordPort } from '@/data/ports';
import { useBackend } from '@/data/queries';
import { Button, useToast } from '@/ui';
import { AuthLayout, FormError } from './AuthLayout';
import { NewPasswordField } from './fields';
import { useAuthForm } from './useAuthForm';
import { passwordError } from './validation';
import styles from './Auth.module.css';

/** Changement de mot de passe d'un compte connecté (depuis les réglages ; route gardée par `RequireAuth`). */
export function ResetPasswordScreen() {
  const auth: PasswordPort = useBackend().auth;
  const navigate = useNavigate();
  const toast = useToast();
  const form = useAuthForm();
  const [password, setPassword] = useState('');
  const invalid = passwordError(password);

  const save = async (): Promise<void> => {
    await auth.updatePassword(password);
    toast.show('Mot de passe modifié.', 'success');
    void navigate('/', { replace: true });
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
      <form className={styles.form} noValidate onSubmit={(e) => void form.submit(!!invalid, save)(e)}>
        <NewPasswordField label="Nouveau mot de passe" value={password} onChange={setPassword} error={form.shown(invalid)} />
        <FormError message={form.error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon="check" loading={form.busy}>
          Enregistrer
        </Button>
      </form>
    </AuthLayout>
  );
}
