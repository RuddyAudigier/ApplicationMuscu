import { ValidationError, type TrainingData } from '../ports';

const readOnly = (what: string) => (): Promise<never> =>
  Promise.reject(new ValidationError(`Lecture seule : le coach ne modifie pas ${what} de l’athlète.`));

/**
 * Données d'un athlète vues par son coach : tout se lit ; seul le programme (séances, exercices,
 * variantes) s'écrit. Journal, séries, cycle, semaine type, conseils et remarques restent à l'athlète :
 * le journal est réécrit en entier à chaque sauvegarde de l'athlète, un ajout du coach y serait perdu.
 */
export function coachView(data: TrainingData): TrainingData {
  return {
    exercises: data.exercises,
    sessions: data.sessions,
    performances: {
      list: () => data.performances.list(),
      add: readOnly('les séries'),
      update: readOnly('les séries'),
      remove: readOnly('les séries'),
    },
    coachNotes: { listAll: () => data.coachNotes.listAll(), save: readOnly('les remarques') },
    advice: { get: () => data.advice.get(), save: readOnly('les consignes') },
    cycles: { get: () => data.cycles.get(), save: readOnly('le cycle') },
    weekPlan: { get: () => data.weekPlan.get(), save: readOnly('la semaine type') },
    journal: { get: () => data.journal.get(), save: readOnly('le journal') },
    checkins: { list: () => data.checkins.list(), save: readOnly('les bilans') },
    nutrition: {
      list: (from, to, linkSeconds) => data.nutrition.list(from, to, linkSeconds),
      add: readOnly('les captures'),
      remove: readOnly('les captures'),
    },
  };
}
