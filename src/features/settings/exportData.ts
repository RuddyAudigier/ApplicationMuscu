import type { AuthUser, DataBackend } from '@/data/ports';
import { todayIso } from '@/domain/dates';

/** Version du format d'export, à monter si la structure change. */
const EXPORT_VERSION = 2;

/** Durée de vie des liens vers les captures nutrition (7 jours). */
const LINK_SECONDS = 7 * 24 * 3600;

/**
 * Toutes les données du compte en un fichier JSON lisible (droit d'accès et de portabilité, RGPD) :
 * exercices, séances, séries, notes du coach, conseils, cycle, semaine type, journal (sommeil compris),
 * bilans de la semaine et captures nutrition (liens à télécharger sous 7 jours).
 */
export async function exportFile(backend: DataBackend, user: AuthUser | null): Promise<File> {
  const [exercises, sessions, performances, coachNotes, advice, cycle, weekPlan, journal, checkins, captures] = await Promise.all([
    backend.exercises.list(),
    backend.sessions.list(),
    backend.performances.list(),
    backend.coachNotes.listAll(),
    backend.advice.get(),
    backend.cycles.get(),
    backend.weekPlan.get(),
    backend.journal.get(),
    backend.checkins.list(),
    backend.nutrition.list('2000-01-01', '2100-01-01', LINK_SECONDS),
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
    checkins,
    // Images : liens de téléchargement valables 7 jours.
    nutrition: captures.map((c) => ({ day: c.day, addedAt: c.createdAt, image: c.url })),
  };
  return new File([JSON.stringify(data, null, 2)], `mymuscle-donnees-${todayIso()}.json`, { type: 'application/json' });
}
