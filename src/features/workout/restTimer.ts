import { useCallback, useEffect, useState } from 'react';
import { cancelRestNotification, primeRestSound, scheduleRestNotification } from '@/platform/restAlert';
import { loadActiveWorkout, REST_KEY } from './storage';

/** Durée de repos choisie sur l'appareil, en secondes ; 0 = pas de minuteur. */
const REST_PREF_KEY = 'rest_seconds_v1';
const DEFAULT_REST = 120;
export const REST_CHOICES = [0, 60, 90, 120, 150, 180, 240, 300] as const;
export const REST_STEP = 15;

/** « 2:05 » */
export const formatRest = (seconds: number): string =>
  `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;

export function loadRestSeconds(): number {
  try {
    const raw = localStorage.getItem(REST_PREF_KEY);
    const n = raw === null ? DEFAULT_REST : Number(raw);
    return (REST_CHOICES as readonly number[]).includes(n) ? n : DEFAULT_REST;
  } catch {
    return DEFAULT_REST;
  }
}

export function saveRestSeconds(seconds: number): void {
  try {
    localStorage.setItem(REST_PREF_KEY, String(seconds));
  } catch {
    // Stockage bloqué : la durée par défaut servira.
  }
}

/** Repos en cours : instant de fin et durée totale (ms), gardés sur l'appareil le temps de la séance. */
export interface Rest { endsAt: number; total: number }

function loadRest(): Rest | null {
  try {
    const v = JSON.parse(localStorage.getItem(REST_KEY) ?? 'null') as Partial<Rest> | null;
    return typeof v?.endsAt === 'number' && typeof v.total === 'number' && v.endsAt > Date.now()
      ? { endsAt: v.endsAt, total: v.total }
      : null;
  } catch {
    return null;
  }
}

function storeRest(rest: Rest | null): void {
  try {
    if (rest) localStorage.setItem(REST_KEY, JSON.stringify(rest));
    else localStorage.removeItem(REST_KEY);
  } catch {
    // Stockage bloqué : le repos vit seulement à l'écran.
  }
}

/** Minuteur de repos de la séance ; en arrière-plan sur Android, une notification prend le relais. */
export function useRestTimer(): { rest: Rest | null; start: () => void; adjust: (seconds: number) => void; stop: () => void } {
  const [rest, setRest] = useState(loadRest);

  useEffect(() => {
    storeRest(rest);
    if (!rest) return;
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') void scheduleRestNotification(rest.endsAt);
      else void cancelRestNotification();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void cancelRestNotification();
      // Séance terminée ou abandonnée : son repos aussi.
      if (!loadActiveWorkout()) storeRest(null);
    };
  }, [rest]);

  const start = useCallback((): void => {
    const total = loadRestSeconds() * 1000;
    if (total === 0) return;
    primeRestSound();
    setRest({ endsAt: Date.now() + total, total });
  }, []);
  const adjust = useCallback((seconds: number): void => {
    setRest((r) => {
      if (!r) return r;
      const endsAt = r.endsAt + seconds * 1000;
      return endsAt <= Date.now() ? null : { endsAt, total: Math.max(r.total, endsAt - Date.now()) };
    });
  }, []);
  const stop = useCallback((): void => { setRest(null); }, []);
  return { rest, start, adjust, stop };
}
