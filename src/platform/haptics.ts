import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isNative } from './native';

/**
 * Vibration d'un record battu en séance : franche pour un PR, légère pour une prise de données.
 * Sans effet si l'appareil ne vibre pas (navigateur d'ordinateur, tests).
 */
export function vibrateRecord(strong: boolean): void {
  if (isNative()) {
    const done = strong ? Haptics.notification({ type: NotificationType.Success }) : Haptics.impact({ style: ImpactStyle.Light });
    done.catch(() => {
      // vibreur indisponible : le visuel suffit
    });
    return;
  }
  // Navigateur mobile : Vibration API quand elle existe (absente sur iOS et les ordinateurs).
  if ('vibrate' in navigator) navigator.vibrate(strong ? [30, 60, 90] : [25]);
}
