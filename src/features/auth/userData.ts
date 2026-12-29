import { SUPABASE_LOCAL_KEYS, SUPABASE_QUEUE_KEYS } from '@/data/queries';
import { TUTORIAL_KEY } from '@/features/onboarding';
import { ACTIVE_WORKOUT_KEY, LAST_REPORT_KEY, PENDING_KEY } from '@/features/workout';
import { FEEDBACK_READ_KEY } from '@/features/report';
import { SHEETS_URL_KEY } from '@/platform/googleSheets';
import { clearSharedFiles } from '@/platform/share';

/**
 * Données locales propres au compte connecté : effacées quand le compte change (déconnexion,
 * session expirée, autre compte) pour que le suivant ne voie ni la séance, ni le compte rendu,
 * ni la file d'envoi du précédent. Clés importées de leurs modules : un renommage suit tout seul.
 * Les préférences d'appareil (affichage, rappels) et la démo locale restent.
 */
const USER_KEYS = [
  ACTIVE_WORKOUT_KEY,
  LAST_REPORT_KEY,
  PENDING_KEY,
  SHEETS_URL_KEY,
  FEEDBACK_READ_KEY,
  TUTORIAL_KEY,
  ...SUPABASE_LOCAL_KEYS,
  SUPABASE_QUEUE_KEYS.queue,
  SUPABASE_QUEUE_KEYS.failed,
  SUPABASE_QUEUE_KEYS.corrupt,
];

/** Efface les données locales du compte ; un stockage bloqué est ignoré. */
function clearUserData(storage: Storage = localStorage): void {
  for (const key of USER_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      // Stockage bloqué : rien à effacer.
    }
  }
  void clearSharedFiles();
}

/** Compte auquel appartiennent les données locales de l'appareil (survit aux effacements). */
const OWNER_KEY = 'mymuscle_device_owner_v1';

function ownerOf(storage: Storage): string | null {
  try {
    return storage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

/**
 * Compte connecté : s'il n'est pas le propriétaire des données locales, celles du précédent sont
 * d'abord effacées (même si sa session a expiré sans déconnexion).
 */
export function claimLocalData(userId: string, storage: Storage = localStorage): void {
  const owner = ownerOf(storage);
  if (owner === userId) return;
  if (owner !== null) clearUserData(storage);
  try {
    storage.setItem(OWNER_KEY, userId);
  } catch {
    // Stockage bloqué : rien n'est conservé de toute façon.
  }
}

/** Fin de session (déconnexion, suppression, expiration) : données locales du compte effacées. */
export function releaseLocalData(storage: Storage = localStorage): void {
  clearUserData(storage);
  try {
    storage.removeItem(OWNER_KEY);
  } catch {
    // Stockage bloqué : rien à effacer.
  }
}
