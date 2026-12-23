import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from './native';
import { REST_NOTIFICATION_ID } from './notifications';

const CHANNEL = 'repos';
let audio: AudioContext | null = null;

/** Prépare le son pendant un toucher : les navigateurs refusent sinon de le jouer plus tard. */
export function primeRestSound(): void {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => undefined);
  } catch {
    // Son indisponible : il reste l'affichage et la vibration.
  }
}

/** Fin du repos, app ouverte : vibration (Android) et deux bips courts. */
export function playRestAlert(): void {
  try {
    (navigator as Partial<Navigator>).vibrate?.([200, 100, 200]);
    if (!audio || audio.state !== 'running') return;
    for (const delay of [0, 0.25]) {
      const at = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.2);
    }
  } catch {
    // Alerte impossible : l'affichage suffit.
  }
}

/** App en arrière-plan (Android) : notification à la fin du repos, si les notifications sont déjà autorisées. */
export async function scheduleRestNotification(at: number): Promise<void> {
  if (!isNative() || at <= Date.now()) return;
  try {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    await LocalNotifications.createChannel({ id: CHANNEL, name: 'Fin du repos', importance: 4, vibration: true });
    // Alarme exacte seulement si déjà autorisée : sinon le plugin ouvrirait les réglages Android.
    const exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted';
    await LocalNotifications.schedule({
      notifications: [{
        id: REST_NOTIFICATION_ID,
        title: 'Repos terminé',
        body: 'Série suivante !',
        channelId: CHANNEL,
        smallIcon: 'ic_stat_mymuscle',
        iconColor: '#d4f53c',
        schedule: { at: new Date(at), allowWhileIdle: true },
        isExactNotification: exact,
      }],
    });
  } catch (e) {
    console.warn('[repos] Notification impossible :', e);
  }
}

/** Retour dans l'app ou repos arrêté : plus de notification à venir. */
export async function cancelRestNotification(): Promise<void> {
  if (!isNative()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: REST_NOTIFICATION_ID }] });
  } catch {
    // Rien de programmé.
  }
}
