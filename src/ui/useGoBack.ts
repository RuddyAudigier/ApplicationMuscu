import { useLocation, useNavigate } from 'react-router';

/** Retour à l'écran précédent ; arrivée directe (lien, rechargement) : pas d'historique, on ouvre `fallback`. */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate();
  const { key } = useLocation();
  return () => {
    if (key === 'default') void navigate(fallback);
    else void navigate(-1);
  };
}
