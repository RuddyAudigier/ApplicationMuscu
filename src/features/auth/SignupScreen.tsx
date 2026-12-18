import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import type { SignUpPort } from '@/data/ports';
import { useBackend } from '@/data/queries';
import { Button, Field, Sheet } from '@/ui';
import { AuthLayout, FormError } from './AuthLayout';
import { CodeStep } from './CodeStep';
import { EmailField, NewPasswordField } from './fields';
import { PrivacyContent } from './PrivacyContent';
import { useAuthForm } from './useAuthForm';
import { emailError, passwordError } from './validation';
import styles from './Auth.module.css';

const MAX_NAME = 40;

/** Adresse à confirmer : celle qui vient de s'inscrire, ou celle venue de la connexion (`state.verify`). */
interface Pending {
  email: string;
  /** Faux si l'on arrive de la connexion : aucun code ne vient de partir, le renvoi est disponible tout de suite. */
  justSent: boolean;
}

/**
 * Inscription d'un athlète : prénom, e-mail, mot de passe et consentement, puis code à 6 chiffres
 * reçu par e-mail. Depuis la connexion d'un compte pas encore confirmé, ouvre directement l'étape du code.
 */
export function SignupScreen() {
  const auth: SignUpPort = useBackend().auth;
  const location = useLocation();
  const verify: unknown = (location.state as { verify?: unknown } | null)?.verify;
  const [pending, setPending] = useState<Pending | null>(typeof verify === 'string' ? { email: verify, justSent: false } : null);

  if (pending) {
    return (
      <CodeStep
        email={pending.email}
        kicker="Dernière étape"
        title={<>Vérifie ta <em>boîte mail</em>.</>}
        lead={pending.justSent
          ? 'Un code à 6 chiffres vient de partir. Saisis-le ici pour activer ton compte.'
          : 'Saisis le code à 6 chiffres reçu à l’inscription, ou demande-en un nouveau.'}
        submitLabel="Activer mon compte"
        justSent={pending.justSent}
        // Une fois validé, le compte est connecté et l'app s'ouvre (`PublicOnly`).
        onSubmit={(code) => auth.confirmSignUp(pending.email, code)}
        onResend={() => auth.resendSignUpCode(pending.email)}
        onChangeEmail={() => { setPending(null); }}
      />
    );
  }
  return <SignupForm onSent={(email) => { setPending({ email, justSent: true }); }} />;
}

/** Étape 1 : identité, mot de passe et acceptation de la politique de confidentialité. */
function SignupForm({ onSent }: { onSent: (email: string) => void }) {
  const auth: SignUpPort = useBackend().auth;
  const form = useAuthForm();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const nameError = name.trim() === '' ? 'Prénom requis' : undefined;
  const emailInvalid = emailError(email);
  const passwordInvalid = passwordError(password);
  const consentError = form.shown(consent ? undefined : 'Accepte la politique pour créer ton compte.');

  const create = async (): Promise<void> => {
    const { needsConfirmation } = await auth.signUp(name.trim(), email.trim(), password);
    if (needsConfirmation) onSent(email.trim());
  };

  return (
    <AuthLayout
      kicker="Nouvel athlète"
      title={<>Ton carnet, tes <em>records</em>.</>}
      lead="Programme en cycles A/B, tentatives de PR, bilans : tes données restent sur ton compte, privées."
      bars
      footer={
        <p>
          Déjà un compte ?{' '}
          <Link to="/connexion" className={styles.link}>Se connecter</Link>
        </p>
      }
    >
      <form
        className={styles.form}
        noValidate
        onSubmit={(e) => void form.submit(!!nameError || !!emailInvalid || !!passwordInvalid || !consent, create)(e)}
      >
        <Field
          label="Prénom"
          autoComplete="given-name"
          maxLength={MAX_NAME}
          value={name}
          error={form.shown(nameError)}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
        <EmailField value={email} onChange={setEmail} error={form.shown(emailInvalid)} />
        <NewPasswordField value={password} onChange={setPassword} error={form.shown(passwordInvalid)} />
        <div className={styles.consent}>
          <label className={styles.consentLabel}>
            <input
              type="checkbox"
              className={styles.checkbox}
              checked={consent}
              aria-invalid={consentError ? true : undefined}
              aria-describedby={consentError ? 'consent-error' : undefined}
              onChange={(e) => {
                setConsent(e.target.checked);
              }}
            />
            <span>
              J’accepte la politique de confidentialité, y compris l’enregistrement de mes données de sommeil et d’énergie.
            </span>
          </label>
          <button type="button" className={styles.consentLink} onClick={() => { setPrivacyOpen(true); }}>
            Lire la politique de confidentialité
          </button>
          {consentError && <p id="consent-error" className={styles.consentError}>{consentError}</p>}
        </div>
        <FormError message={form.error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon="arrow" loading={form.busy}>
          Créer mon compte
        </Button>
      </form>
      <Sheet open={privacyOpen} onClose={() => { setPrivacyOpen(false); }} title="Confidentialité">
        <PrivacyContent />
      </Sheet>
    </AuthLayout>
  );
}
