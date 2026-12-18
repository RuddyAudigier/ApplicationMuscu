import { useEffect, useState } from 'react';
import {
  onAppResume,
  reminderPermissionGranted,
  remindersAvailable,
  requestReminderPermission,
  type ReminderPrefs,
} from '@/platform/notifications';
import { Field, Switch, useToast } from '@/ui';
import styles from '../SettingsScreen.module.css';

/** Rappels de séance : activation (avec autorisation Android) et heure ; état tenu par l'écran. */
export function ReminderPanel({ prefs, onChange }: { prefs: ReminderPrefs; onChange: (next: ReminderPrefs) => void }) {
  const toast = useToast();
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const check = () => {
      reminderPermissionGranted().then((ok) => { setBlocked(!ok); }, () => { setBlocked(false); });
    };
    check();
    return onAppResume(check);
  }, [prefs.enabled]);

  const toggle = async () => {
    if (prefs.enabled) {
      onChange({ ...prefs, enabled: false });
      return;
    }
    let granted = false;
    try {
      granted = await requestReminderPermission();
    } catch (e) {
      console.warn('[rappels] Permission impossible à demander :', e);
    }
    if (!granted) {
      toast.show('Notifications refusées : autorise-les dans les paramètres Android.', 'error');
      return;
    }
    onChange({ ...prefs, enabled: true });
  };

  return (
    <div className={styles.stack}>
      <p className={styles.text}>Rappel de séance et veille de bascule, d’après ta semaine type.</p>
      <Switch label="Rappel de séance" checked={prefs.enabled} onChange={() => { void toggle(); }} />
      {prefs.enabled && blocked && remindersAvailable() && (
        <p className={styles.warning} role="alert">
          Notifications bloquées dans les paramètres Android : aucun rappel ne sera envoyé.
        </p>
      )}
      <Field
        label="Heure du rappel"
        type="time"
        value={prefs.time}
        onChange={(e) => {
          if (e.target.value) onChange({ ...prefs, time: e.target.value });
        }}
      />
    </div>
  );
}
