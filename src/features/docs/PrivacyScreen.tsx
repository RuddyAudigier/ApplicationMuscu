import { useNavigate } from 'react-router';
import { Brand, PrivacyContent, useSession } from '@/features/auth';
import { IconButton } from '@/ui';
import styles from './Docs.module.css';

/** Politique de confidentialité, lisible sans compte (lien de l'inscription et des réglages). */
export function PrivacyScreen() {
  const navigate = useNavigate();
  const { status } = useSession();
  return (
    <div className={styles.page}>
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.top}>
        <IconButton
          icon="back"
          label="Retour"
          variant="surface"
          onClick={() => {
            if (window.history.length > 1) void navigate(-1);
            else void navigate(status === 'signedIn' ? '/settings' : '/connexion');
          }}
        />
        <Brand />
      </header>
      <header className={styles.hero}>
        <p className={styles.kicker}>Confidentialité</p>
        <h1 className={styles.title}>
          Tes données restent <em>les tiennes</em>.
        </h1>
        <p className={styles.lead}>Ce que MyMuscle enregistre, pourquoi, où, et comment tout récupérer ou tout effacer.</p>
      </header>
      <PrivacyContent />
    </div>
  );
}
