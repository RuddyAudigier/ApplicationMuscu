import { PrivacyContent, useSession } from '@/features/auth';
import { DocsLayout } from './DocsLayout';

/** Politique de confidentialité, lisible sans compte (lien de l'inscription et des réglages). */
export function PrivacyScreen() {
  const { status } = useSession();
  return (
    <DocsLayout
      kicker="Confidentialité"
      title={<>Tes données restent <em>les tiennes</em>.</>}
      lead="Ce que MyMuscle enregistre, pourquoi, où, et comment tout récupérer ou tout effacer."
      fallback={status === 'signedIn' ? '/settings' : '/connexion'}
    >
      <PrivacyContent />
    </DocsLayout>
  );
}
