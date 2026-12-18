import type { AuthUser, DataBackend } from '@/data/ports';
import { todayIso } from '@/domain/dates';

/** Version du format d'export, à monter si la structure change. */
const EXPORT_VERSION = 1;

/**
 * Toutes les données du compte en un fichier JSON lisible (droit d'accès et de portabilité, RGPD) :
 * exercices, séances, séries, notes du coach, conseils, cycle, semaine type et journal (sommeil compris).
 */
export async function exportFile(backend: DataBackend, user: AuthUser | null): Promise<File> {
  const [exercises, sessions, performances, coachNotes, advice, cycle, weekPlan, journal] = await Promise.all([
    backend.exercises.list(),
    backend.sessions.list(),
    backend.performances.list(),
    backend.coachNotes.listAll(),
    backend.advice.get(),
    backend.cycles.get(),
    backend.weekPlan.get(),
    backend.journal.get(),
  ]);
  const data = {
    app: 'MyMuscle',
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    account: user ? { email: user.email, name: user.name } : null,
    exercises,
    sessions,
    performances,
    coachNotes,
    advice,
    cycle,
    weekPlan,
    journal,
  };
  return new File([JSON.stringify(data, null, 2)], `mymuscle-donnees-${todayIso()}.json`, { type: 'application/json' });
}
