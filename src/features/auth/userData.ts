import { SUPABASE_QUEUE_KEYS } from '@/data/queries';

/**
 * Données locales propres au compte connecté : effacées à la déconnexion pour que le compte
 * suivant sur l'appareil ne voie ni la séance, ni le compte rendu, ni la file d'envoi du précédent.
 * Les préférences d'appareil (affichage, rappels) et la démo locale restent.
 */
const USER_KEYS = [
  'workout_state_v2',
  'mymuscle_last_report_v1',
  'mymuscle_pending_reports_v1',
  'google_sheets_url_v1',
  'mymuscle_cycles_v1',
  'mymuscle_week_plan_v1',
  'mymuscle_journal_v1',
  SUPABASE_QUEUE_KEYS.queue,
  SUPABASE_QUEUE_KEYS.failed,
  SUPABASE_QUEUE_KEYS.corrupt,
];

export function clearUserData(storage: Storage = localStorage): void {
  for (const key of USER_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      // Stockage bloqué : rien à effacer.
    }
  }
}
