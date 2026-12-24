import { useCreateExercises, type CreateExercisesResult } from '@/data/queries';
import { catalogDraft, EXERCISE_CATALOG, isOwned, type CatalogExercise } from '@/domain/exerciseCatalog';
import { plural } from '@/domain/text';
import { errorText } from './exerciseLogic';

/** Exercices cochés pas encore dans le compte, dans l'ordre de la base (ceux qui restent à ajouter). */
export function pendingFromCatalog(selected: ReadonlySet<string>, owned: Set<string>): CatalogExercise[] {
  return EXERCISE_CATALOG.filter((e) => selected.has(e.id) && !isOwned(e, owned));
}

/** « Ajouter 3 exercices » ; `fallback` quand rien n'est coché. */
export function addLabel(count: number, fallback: string): string {
  return count > 0 ? `Ajouter ${plural(count, 'exercice', 'exercices')}` : fallback;
}

/** Issue d'un ajout : tout ajouté, ou message d'erreur (avec le nombre déjà ajouté s'il y en a). */
export type AddOutcome = { ok: true; added: number } | { ok: false; added: number; message: string };

function outcome(total: number, result: CreateExercisesResult): AddOutcome {
  const added = result.created.length;
  if (!result.error) return { ok: true, added };
  const prefix = added > 0 ? `${String(added)} sur ${String(total)} ajoutés, la suite a échoué` : 'Ajout impossible';
  return { ok: false, added, message: errorText(prefix, result.error) };
}

/**
 * Ajoute au compte les exercices cochés de la base, un par un. En cas d'échec, ceux déjà créés
 * restent (ils passent « Déjà ajouté ») : réessayer n'ajoute que les manquants.
 */
export function useAddFromCatalog() {
  const create = useCreateExercises();
  const add = (list: CatalogExercise[], done: (o: AddOutcome) => void): void => {
    create.mutate(list.map(catalogDraft), {
      onSuccess: (result) => {
        done(outcome(list.length, result));
      },
      onError: (error) => {
        done({ ok: false, added: 0, message: errorText('Ajout impossible', error) });
      },
    });
  };
  return { add, pending: create.isPending };
}
