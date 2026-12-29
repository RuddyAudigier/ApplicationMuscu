import type { Exercise, ExerciseDraft } from './model';
import { normalizeSearch } from './names';
import { DEFAULT_VARIANT, variantLabel } from './variants';

/** Familles de la base d'exercices, dans l'ordre des filtres. */
export const CATALOG_FAMILIES = ['Jambes', 'Poussée', 'Tirage', 'Bras', 'Abdos'] as const;
export type CatalogFamily = (typeof CATALOG_FAMILIES)[number];

/**
 * Exercice de la base : identifiant stable, muscles pris dans `MUSCLE_CATALOG`,
 * variantes dans l'ordre (la première est celle par défaut ; `DEFAULT_VARIANT` s'affiche « Classique »).
 */
export interface CatalogExercise {
  id: string;
  name: string;
  family: CatalogFamily;
  muscles: readonly string[];
  variants: readonly string[];
}

const C = DEFAULT_VARIANT;

/** Ligne compacte : [id, nom, muscles, variantes (vide = Classique seule)]. */
type Row = [string, string, string[], string[]?];

const ROWS: Record<CatalogFamily, Row[]> = {
  Jambes: [
    ['squat', 'Squat', ['Quadriceps', 'Fessiers'], [C, 'Pause 2 temps', 'Front squat']],
    ['presse', 'Presse à cuisses', ['Quadriceps', 'Fessiers'], [C, 'Pieds hauts']],
    ['hack-squat', 'Hack squat', ['Quadriceps', 'Fessiers']],
    ['fentes-bulgares', 'Fentes bulgares', ['Quadriceps', 'Fessiers'], ['Haltères', 'Barre']],
    ['fentes-marchees', 'Fentes marchées', ['Quadriceps', 'Fessiers']],
    ['sdt-roumain', 'Soulevé de terre roumain', ['Ischio-jambiers', 'Fessiers', 'Bas du dos'], ['Barre', 'Haltères']],
    ['leg-curl-assis', 'Leg curl assis', ['Ischio-jambiers']],
    ['leg-curl-allonge', 'Leg curl allongé', ['Ischio-jambiers']],
    ['leg-extension', 'Leg extension', ['Quadriceps']],
    ['hip-thrust', 'Hip thrust', ['Fessiers', 'Ischio-jambiers'], ['Barre', 'Machine']],
    ['mollets-debout', 'Mollets debout', ['Mollets']],
    ['mollets-assis', 'Mollets assis', ['Mollets']],
    ['adducteurs', 'Adducteurs machine', ['Abducteurs']],
    ['abducteurs', 'Abducteurs machine', ['Abducteurs', 'Fessiers']],
  ],
  Poussée: [
    ['dev-couche', 'Développé couché', ['Pectoraux', 'Triceps', 'Épaules'], [C, 'Pause 2 temps', 'Prise serrée']],
    ['dev-incline', 'Développé incliné', ['Pectoraux', 'Épaules', 'Triceps'], ['Barre', 'Haltères']],
    ['dev-decline', 'Développé décliné', ['Pectoraux', 'Triceps']],
    ['dev-halteres', 'Développé haltères', ['Pectoraux', 'Triceps', 'Épaules']],
    ['dips', 'Dips', ['Pectoraux', 'Triceps'], ['Lestés', 'Poids du corps']],
    ['ecarte-poulie', 'Écarté poulie', ['Pectoraux']],
    ['pec-deck', 'Pec deck', ['Pectoraux']],
    ['pompes', 'Pompes', ['Pectoraux', 'Triceps'], ['Poids du corps', 'Lestées']],
    ['dev-militaire', 'Développé militaire', ['Épaules', 'Triceps'], ['Barre debout', 'Haltères assis']],
    ['elevations-laterales', 'Élévations latérales', ['Épaules'], ['Haltères', 'Poulie']],
    ['oiseau', 'Oiseau', ['Épaules', 'Trapèzes'], ['Haltères', 'Machine']],
  ],
  Tirage: [
    ['sdt', 'Soulevé de terre', ['Bas du dos', 'Fessiers', 'Ischio-jambiers'], [C, 'Sumo', 'Déficit']],
    ['tractions', 'Tractions', ['Grand dorsal', 'Biceps'], ['Pronation', 'Supination', 'Lestées']],
    ['tirage-vertical', 'Tirage vertical', ['Grand dorsal', 'Biceps'], ['Prise large', 'Prise serrée']],
    ['rowing-barre', 'Rowing barre', ['Grand dorsal', 'Trapèzes', 'Biceps'], ['Pronation', 'Supination']],
    ['rowing-haltere', 'Rowing haltère', ['Grand dorsal', 'Biceps']],
    ['rowing-poulie', 'Rowing poulie basse', ['Grand dorsal', 'Trapèzes']],
    ['tirage-horizontal', 'Tirage horizontal machine', ['Grand dorsal', 'Trapèzes']],
    ['pull-over', 'Pull-over poulie', ['Grand dorsal']],
    ['shrug', 'Shrug', ['Trapèzes'], ['Barre', 'Haltères']],
    ['face-pull', 'Face pull', ['Épaules', 'Trapèzes']],
    ['good-morning', 'Good morning', ['Ischio-jambiers', 'Bas du dos']],
    ['extensions-lombaires', 'Extensions lombaires', ['Bas du dos', 'Fessiers']],
  ],
  Bras: [
    ['curl-barre', 'Curl barre', ['Biceps'], ['Barre droite', 'Barre EZ']],
    ['curl-halteres', 'Curl haltères', ['Biceps']],
    ['curl-marteau', 'Curl marteau', ['Biceps', 'Avant-bras']],
    ['curl-incline', 'Curl incliné', ['Biceps']],
    ['curl-pupitre', 'Curl pupitre', ['Biceps']],
    ['curl-poulie', 'Curl poulie', ['Biceps']],
    ['ext-triceps-poulie', 'Extension triceps poulie', ['Triceps'], ['Corde', 'Barre']],
    ['barre-front', 'Barre au front', ['Triceps']],
    ['ext-nuque', 'Extension nuque haltère', ['Triceps']],
    ['dips-banc', 'Dips banc', ['Triceps']],
    ['curl-poignets', 'Curl poignets', ['Avant-bras']],
  ],
  Abdos: [
    ['crunch-poulie', 'Crunch poulie', ['Abdominaux']],
    ['releve-jambes', 'Relevé de jambes suspendu', ['Abdominaux', 'Psoas']],
    ['gainage', 'Gainage', ['Abdominaux'], ['Planche', 'Latéral']],
    ['roue', 'Roue abdominale', ['Abdominaux']],
    ['crunch', 'Crunch', ['Abdominaux']],
    ['rotation-poulie', 'Rotation poulie (Pallof)', ['Abdominaux']],
  ],
};

/** Base d'exercices proposée au premier lancement et dans Exercices › Ajouter exo base. */
export const EXERCISE_CATALOG: readonly CatalogExercise[] = CATALOG_FAMILIES.flatMap((family) =>
  ROWS[family].map(([id, name, muscles, variants]) => ({ id, name, family, muscles, variants: variants ?? [C] })),
);

/** « Les 6 classiques en un toucher » : squat, couché, terre, tractions, militaire, rowing. */
export const CLASSICS_PACK: readonly string[] = ['squat', 'dev-couche', 'sdt', 'tractions', 'dev-militaire', 'rowing-barre'];

/** « 3 variantes », « Classique » : résumé des variantes d'un exercice de la base. */
export function variantsSummary(e: CatalogExercise): string {
  return e.variants.length > 1 ? `${String(e.variants.length)} variantes` : variantLabel(e.variants[0] ?? C);
}

/** Exercice de la base copié dans le compte : exercice normal, première variante par défaut. */
export function catalogDraft(e: CatalogExercise): ExerciseDraft {
  return {
    name: e.name,
    description: '',
    muscleGroups: [...e.muscles],
    variants: e.variants.map((name, i) => ({ id: null, exerciseId: null, name, isDefault: i === 0 })),
  };
}

/** Noms déjà présents dans le compte (casse et accents ignorés) : ces exercices ne se rajoutent pas. */
export function ownedNames(exercises: readonly Pick<Exercise, 'name'>[]): Set<string> {
  return new Set(exercises.map((e) => normalizeSearch(e.name)));
}

export const isOwned = (e: CatalogExercise, owned: Set<string>): boolean => owned.has(normalizeSearch(e.name));

/** Exercices de la famille (ou tous) dont le nom ou un muscle contient la recherche. */
export function searchCatalog(query: string, family: CatalogFamily | null): CatalogExercise[] {
  const q = normalizeSearch(query);
  return EXERCISE_CATALOG.filter(
    (e) => (family === null || e.family === family) && (!q || normalizeSearch(`${e.name} ${e.muscles.join(' ')}`).includes(q)),
  );
}
