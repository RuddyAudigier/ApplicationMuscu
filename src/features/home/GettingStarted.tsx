import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCycleState, useExercises, useSessions, useWeekPlan } from '@/data/queries';
import { hasSchedule } from '@/domain/planning';
import { useSession } from '@/features/auth';
import { Icon, ProgressBar, type IconName } from '@/ui';
import styles from './GettingStarted.module.css';

/** Comptes qui ont masqué la carte sur cet appareil. */
const HIDDEN_KEY = 'mymuscle_getting_started_hidden_v1';

/** Identifiants des comptes ayant masqué la carte ; liste vide si illisible. */
function readHidden(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function hide(userId: string): void {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify([...readHidden(), userId]));
  } catch {
    // stockage indisponible : la carte sera simplement réaffichée
  }
}

interface Step { id: string; icon: IconName; title: string; detail: string; done: boolean; go: () => void }

/**
 * Premiers pas d'un compte neuf : cycles, exercices, séances A et B, semaine type.
 * Chaque étape se coche d'elle-même d'après les données ; la carte disparaît une fois tout fait ou masquée.
 */
export function GettingStarted() {
  const navigate = useNavigate();
  const { user } = useSession();
  const cycle = useCycleState();
  const exercises = useExercises();
  const sessions = useSessions();
  const plan = useWeekPlan();
  const [hidden, setHidden] = useState(() => (user ? readHidden().includes(user.id) : true));

  if (hidden || !user || !cycle.isSuccess || !exercises.isSuccess || !sessions.isSuccess || !plan.isSuccess) return null;

  const hasA = sessions.data.some((s) => s.cycle === 'A');
  const hasB = sessions.data.some((s) => s.cycle === 'B');
  const steps: Step[] = [
    {
      id: 'cycle',
      icon: 'repeat',
      title: 'Règle tes cycles A/B',
      detail: 'Durée des blocs et cycle de départ.',
      done: cycle.data !== null,
      go: () => { void navigate('/settings', { state: { panel: 'duration' } }); },
    },
    {
      id: 'exercises',
      icon: 'dumbbell',
      title: 'Ajoute tes exercices',
      detail: 'Avec leurs variantes (pausé, tempo…).',
      done: exercises.data.length > 0,
      go: () => { void navigate('/exercises'); },
    },
    {
      id: 'sessions',
      icon: 'list',
      title: 'Crée tes séances A et B',
      detail: hasA === hasB ? 'Une séance par cycle au minimum.' : `Reste la séance du cycle ${hasA ? 'B' : 'A'}.`,
      done: hasA && hasB,
      go: () => { void navigate('/program'); },
    },
    {
      id: 'week',
      icon: 'calendar',
      title: 'Remplis ta semaine type',
      detail: 'Quel jour, quelle séance : l’accueil te la proposera.',
      done: hasSchedule(plan.data),
      go: () => { void navigate('/program'); },
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;
  const next = steps.find((s) => !s.done);

  return (
    <section className={styles.card} aria-labelledby="getting-started">
      <div className={styles.head}>
        <div>
          <p className={styles.kicker}>Bien démarrer</p>
          <h2 id="getting-started" className={styles.title}>
            {user.name ? `Bienvenue, ${user.name}` : 'Bienvenue'}
          </h2>
        </div>
        <button
          type="button"
          className={styles.hide}
          onClick={() => {
            hide(user.id);
            setHidden(true);
          }}
        >
          Masquer
        </button>
      </div>
      <ProgressBar label="Étapes faites" value={doneCount} max={steps.length} className={styles.progress} />
      <p className={styles.count}>
        {doneCount} sur {steps.length} étapes avant ta première séance
      </p>
      <ol className={styles.steps}>
        {steps.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className={styles.step}
              data-done={s.done || undefined}
              data-next={s === next || undefined}
              onClick={s.go}
            >
              <span className={styles.stepIcon} aria-hidden="true">
                <Icon name={s.done ? 'check' : s.icon} size={18} />
              </span>
              <span className={styles.stepText}>
                <span className={styles.stepTitle}>
                  {s.title}
                  {s.done && <span className="visually-hidden"> (fait)</span>}
                </span>{' '}
                <span className={styles.stepDetail}>{s.detail}</span>
              </span>
              {!s.done && <Icon name="chevron" size={18} className={styles.chevron} />}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
