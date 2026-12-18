import { useState, type SyntheticEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { DEMO_CODE } from '@/data/mock/auth.repo';
import { useBackend } from '@/data/queries';
import { Button, Field, PasswordField, Sheet } from '@/ui';
import { AuthLayout, FormError } from './AuthLayout';
import { CodeField, codeError, ResendCode } from './CodeField';
import { PasswordStrength } from './PasswordStrength';
import { PrivacyContent } from './PrivacyContent';
import { emailError, messageOf, passwordError } from './validation';
import styles from './Auth.module.css';

const MAX_NAME = 40;

/**
 * Inscription d'un athlète : prénom, e-mail, mot de passe, puis code à 6 chiffres reçu par e-mail.
 * Depuis la connexion d'un compte pas encore confirmé (`state.verify` = e-mail), ouvre directement l'étape du code.
 */
export function SignupScreen() {
  const { auth } = useBackend();
  const location = useLocation();
  const verify: unknown = (location.state as { verify?: unknown } | null)?.verify;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(typeof verify === 'string' ? verify : null);
  /** Arrivé depuis la connexion : aucun code ne vient de partir, le renvoi est disponible tout de suite. */
  const [justSent, setJustSent] = useState(typeof verify !== 'string');
  const nameError = name.trim() === '' ? 'Prénom requis' : undefined;
  const emailInvalid = emailError(email);
  const passwordInvalid = passwordError(password);

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (nameError || emailInvalid || passwordInvalid || !consent) return;
    setBusy(true);
    try {
      const { needsConfirmation } = await auth.signUp(name.trim(), email.trim(), password);
      if (needsConfirmation) {
        setJustSent(true);
        setSentTo(email.trim());
      }
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) return <ConfirmStep email={sentTo} justSent={justSent} onChangeEmail={() => { setSentTo(null); }} />;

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
      <form className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        <Field
          label="Prénom"
          autoComplete="given-name"
          maxLength={MAX_NAME}
          value={name}
          error={tried ? nameError : undefined}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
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
          autoComplete="new-password"
          hint="8 caractères minimum, avec au moins une lettre et un chiffre."
          value={password}
          error={tried ? passwordInvalid : undefined}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
        <PasswordStrength password={password} />
        <div className={styles.consent}>
          <label className={styles.consentLabel}>
            <input
              type="checkbox"
              className={styles.checkbox}
              checked={consent}
              aria-invalid={tried && !consent ? true : undefined}
              aria-describedby={tried && !consent ? 'consent-error' : undefined}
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
          {tried && !consent && (
            <p id="consent-error" className={styles.consentError}>Accepte la politique pour créer ton compte.</p>
          )}
        </div>
        <FormError message={error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon="arrow" loading={busy}>
          Créer mon compte
        </Button>
      </form>
      <Sheet open={privacyOpen} onClose={() => { setPrivacyOpen(false); }} title="Confidentialité">
        <PrivacyContent />
      </Sheet>
    </AuthLayout>
  );
}

/** Étape 2 : code reçu par e-mail ; une fois validé, le compte est connecté et l'app s'ouvre (`PublicOnly`). */
function ConfirmStep({ email, justSent, onChangeEmail }: { email: string; justSent: boolean; onChangeEmail: () => void }) {
  const { auth, kind } = useBackend();
  const [code, setCode] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invalid = codeError(code);

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (invalid) return;
    setBusy(true);
    try {
      await auth.confirmSignUp(email, code);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  const resend = async (): Promise<void> => {
    setError(null);
    try {
      await auth.resendSignUpCode(email);
    } catch (err) {
      setError(messageOf(err));
      throw err;
    }
  };

  return (
    <AuthLayout
      kicker="Dernière étape"
      title={<>Vérifie ta <em>boîte mail</em>.</>}
      lead={justSent ? 'Un code à 6 chiffres vient de partir. Saisis-le ici pour activer ton compte.' : 'Saisis le code à 6 chiffres reçu à l’inscription, ou demande-en un nouveau.'}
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
        <CodeField value={code} onChange={setCode} error={tried ? invalid : undefined} />
        <FormError message={error} />
        <Button type="submit" variant="accent" size="lg" fullWidth icon="check" loading={busy}>
          Activer mon compte
        </Button>
        <ResendCode onResend={resend} justSent={justSent} />
        <button type="button" className={styles.textButton} onClick={onChangeEmail}>
          Changer d’adresse e-mail
        </button>
      </form>
    </AuthLayout>
  );
}
