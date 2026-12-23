import { parseEnergy } from '@/domain/journal';
import type { Report } from '@/domain/report';
import { parseWorkoutState, type WorkoutState } from '@/domain/workout';

/** Séance en cours, persistée pour survivre à une fermeture de l'app. */
export const ACTIVE_WORKOUT_KEY = 'workout_state_v2';
/** Repos en cours (fin du compte à rebours). */
export const REST_KEY = 'workout_rest_v1';
/** Dernier compte rendu, visible depuis l'accueil jusqu'à la séance suivante. */
export const LAST_REPORT_KEY = 'mymuscle_last_report_v1';

const read = (key: string): unknown => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
};

/** `false` si le stockage est indisponible (navigation privée, quota) : l'appelant prévient. */
const write = (key: string, value: unknown): boolean => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.error(`[workout] Écriture de ${key} impossible :`, e);
    return false;
  }
};

/** Séance en cours gardée sur l'appareil ; `null` si aucune ou illisible. */
export const loadActiveWorkout = (): WorkoutState | null => parseWorkoutState(read(ACTIVE_WORKOUT_KEY));
/** `true` si la séance est bien écrite sur l'appareil. */
export const saveActiveWorkout = (state: WorkoutState | null): boolean => write(ACTIVE_WORKOUT_KEY, state);

const isReport = (v: unknown): v is Report =>
  typeof v === 'object' && v !== null && Array.isArray((v as { exercises?: unknown }).exercises);

/** Comptes rendus enregistrés avant l'état du jour : champs absents → valeurs par défaut. */
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isWarmupDone = (v: unknown): v is Report['warmup'][number] =>
  isRec(v) && typeof v.name === 'string' && typeof v.detail === 'string';
const isWarmupSetDone = (v: unknown): v is Report['exercises'][number]['warmupSets'][number] =>
  isRec(v) && typeof v.reps === 'number' && (v.weight === null || typeof v.weight === 'number');

const STATUSES: readonly unknown[] = ['pr', 'equaled', 'below'];
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Anciens comptes rendus : forme du jour et état par exercice retirés, champs récents par défaut. */
const normalizeReport = (r: Report): Report => {
  const loose = { ...r } as unknown as Report & { form?: unknown; logId?: unknown; mood?: unknown; warmup?: unknown };
  Reflect.deleteProperty(loose, 'form');
  return {
    ...loose,
    logId: typeof loose.logId === 'string' ? loose.logId : null,
    mood: str(loose.mood),
    warmup: Array.isArray(loose.warmup) ? (loose.warmup as unknown[]).filter(isWarmupDone) : [],
    exercises: r.exercises.map((e) => {
      const { feeling, ...ex } = e as unknown as Report['exercises'][number] & { feeling?: unknown };
      const loose = ex as unknown as Record<string, unknown>;
      return {
        ...ex,
        exerciseId: str(loose.exerciseId),
        energy: parseEnergy(loose.energy, feeling),
        variant: str(loose.variant),
        setup: str(loose.setup),
        note: str(loose.note),
        // « · fatigué » n'est plus affiché : le nombre de séries faites suffit.
        seriesLabel: str(loose.seriesLabel).replace(/ · fatigué$/, ''),
        warmupSets: Array.isArray(loose.warmupSets) ? (loose.warmupSets as unknown[]).filter(isWarmupSetDone) : [],
        series: Array.isArray(loose.series)
          ? (loose.series as Report['exercises'][number]['series']).map((s) => ({
              ...s,
              status: STATUSES.includes(s.status) ? s.status : s.isPr ? 'pr' : null,
            }))
          : [],
      };
    }),
  };
};

/** Dernier compte rendu gardé sur l'appareil ; `null` si aucun ou illisible. */
export const loadLastReport = (): Report | null => {
  const v = read(LAST_REPORT_KEY);
  return isReport(v) ? normalizeReport(v) : null;
};
/** Garde (ou efface avec `null`) le dernier compte rendu ; `true` si bien écrit. */
export const saveLastReport = (report: Report | null): boolean => write(LAST_REPORT_KEY, report);
