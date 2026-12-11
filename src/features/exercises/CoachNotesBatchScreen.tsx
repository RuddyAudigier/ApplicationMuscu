import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useExercises } from '@/data/queries';
import type { Exercise } from '@/domain/model';
import { Button, ErrorNotice, PageHeader, Skeleton } from '@/ui';
import { CoachNotesField } from './CoachNotesField';
import { CoachVariantNotesSection } from './SetupNotesSection';
import styles from './CoachNotesBatchScreen.module.css';

/**
 * Remarques du coach de toute une séance sur une seule page : le coach les envoie au fil de la
 * séance, on les écoute d'un coup puis on remplit chaque exercice en faisant défiler.
 * Chaque champ s'enregistre à sa sortie, comme sur la fiche exercice.
 */
export function CoachNotesBatchScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const exercisesQuery = useExercises();
  const ids = (params.get('ids') ?? '').split(',').filter((id) => id !== '');
  const title = params.get('titre') ?? '';
  const list = [...new Set(ids)]
    .map((id) => exercisesQuery.data?.find((e) => e.id === id))
    .filter((e): e is Exercise => e !== undefined);

  return (
    <div className={styles.screen}>
      <PageHeader
        title="Coach"
        onBack={() => {
          // Arrivée directe (lien, rechargement) : pas d'historique où revenir.
          if (location.key === 'default') void navigate('/program');
          else void navigate(-1);
        }}
      />
      <p className={styles.subtitle}>Remarques du coach{title === '' ? '' : ` · ${title}`}</p>
      <p className={styles.hint}>Chaque remarque s’enregistre dès que tu passes au champ suivant.</p>

      {exercisesQuery.isPending ? (
        <div role="status" aria-busy="true" className={styles.list}>
          <span className="visually-hidden">Chargement des exercices…</span>
          <Skeleton height={140} />
          <Skeleton height={140} />
        </div>
      ) : exercisesQuery.isError ? (
        <ErrorNotice
          message="Impossible de charger les exercices. Vérifie ta connexion puis réessaie."
          onRetry={() => { void exercisesQuery.refetch(); }}
        />
      ) : list.length === 0 ? (
        <p className={styles.hint}>Aucun exercice dans cette séance.</p>
      ) : (
        <ol className={styles.list}>
          {list.map((exercise, i) => (
            <li key={exercise.id} className={styles.card}>
              <h2 className={styles.name}>
                <span className={styles.index}>{i + 1}</span> {exercise.name}
              </h2>
              <CoachNotesField exercise={exercise} />
              <CoachVariantNotesSection exercise={exercise} />
            </li>
          ))}
        </ol>
      )}

      {list.length > 0 && (
        <Button
          variant="accent"
          size="lg"
          fullWidth
          onClick={() => {
            if (location.key === 'default') void navigate('/program');
            else void navigate(-1);
          }}
        >
          Terminé
        </Button>
      )}
    </div>
  );
}
