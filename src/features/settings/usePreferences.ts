import { useState } from 'react';
import { loadReminderPrefs, saveReminderPrefs, type ReminderPrefs } from '@/platform/notifications';
import { useToast } from '@/ui';
import { applyPreferences, loadPreferences, savePreferences, type DisplayPreferences } from './preferences';

/** Préférences d'affichage : appliquées tout de suite, mémorisées sur l'appareil (échec signalé). */
export function useDisplayPreferences(): [DisplayPreferences, (next: DisplayPreferences) => void] {
  const toast = useToast();
  const [prefs, setPrefs] = useState<DisplayPreferences>(() => loadPreferences());
  const update = (next: DisplayPreferences) => {
    setPrefs(next);
    applyPreferences(next);
    if (!savePreferences(next)) toast.show('Réglage appliqué, mais il n’a pas pu être mémorisé sur cet appareil.', 'error');
  };
  return [prefs, update];
}

/** Rappels de séance : état de l'écran et préférences enregistrées, tenus ensemble. */
export function useReminderPreferences(): [ReminderPrefs, (next: ReminderPrefs) => void] {
  const [prefs, setPrefs] = useState<ReminderPrefs>(() => loadReminderPrefs());
  const update = (next: ReminderPrefs) => {
    setPrefs(next);
    saveReminderPrefs(next);
  };
  return [prefs, update];
}
