import { useEffect, useState } from 'react';
import { reminderPermissionGranted, remindersAvailable, requestReminderPermission } from '@/platform/notifications';
import { Button, Pill } from '@/ui';
import { formatRest, loadRestSeconds, REST_CHOICES, saveRestSeconds } from './restTimer';
import styles from './WorkoutScreen.module.css';

/** Durée de repos entre les séries, gardée sur l'appareil (Réglages et options de la séance). */
export function RestPanel({ onChange }: { onChange?: () => void }) {
  const [seconds, setSeconds] = useState(loadRestSeconds);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!remindersAvailable()) return;
    reminderPermissionGranted().then((ok) => { setBlocked(!ok); }, () => undefined);
  }, []);
  return (
    <div className={styles.rest}>
      <span className={styles.restLabel}>Repos entre les séries</span>
      <div role="radiogroup" aria-label="Repos entre les séries" className={styles.restChoices}>
        {REST_CHOICES.map((s) => (
          <Pill
            key={s}
            tone="accent"
            selected={s === seconds}
            onSelect={() => {
              saveRestSeconds(s);
              setSeconds(s);
              onChange?.();
            }}
          >
            {s === 0 ? 'Aucun' : formatRest(s)}
          </Pill>
        ))}
      </div>
      <p className={styles.restHint}>Le compte à rebours part quand tu valides une série.</p>
      {blocked && seconds > 0 && (
        <Button
          variant="secondary"
          icon="bell"
          onClick={() => {
            requestReminderPermission().then((ok) => { setBlocked(!ok); }, () => undefined);
          }}
        >
          Être prévenu écran éteint
        </Button>
      )}
    </div>
  );
}
