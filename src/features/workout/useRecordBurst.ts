import { useEffect, useRef, useState } from 'react';
import type { ReportPrKind } from '@/domain/report';
import type { WorkoutState } from '@/domain/workout';
import { vibrateRecord } from '@/platform/haptics';

/** Une série validée il y a moins de ce délai est « à l'instant » (pas au rechargement de la séance). */
const FRESH_MS = 5000;
/** Durée de l'animation de la pastille. */
const BURST_MS = 900;

export interface RecordBurst { ex: number; serie: number }

/**
 * Moment record : quand une série qu'on vient de valider bat un record, vibration et animation
 * de sa pastille. Les PR déjà là à l'ouverture de la séance ne déclenchent rien.
 */
export function useRecordBurst(kinds: (ReportPrKind | null)[][] | null, state: WorkoutState): RecordBurst | null {
  const seen = useRef<Set<string> | null>(null);
  const [burst, setBurst] = useState<RecordBurst | null>(null);

  useEffect(() => {
    if (!kinds) return;
    const keys = new Set<string>();
    let fresh: (RecordBurst & { strong: boolean }) | null = null;
    for (const [ex, row] of kinds.entries()) {
      for (const [serie, kind] of row.entries()) {
        if (!kind) continue;
        const key = `${String(ex)}:${String(serie)}`;
        keys.add(key);
        if (!seen.current || seen.current.has(key)) continue;
        const at = state.exercises[ex]?.series[serie]?.validatedAt;
        if (at && Date.now() - Date.parse(at) < FRESH_MS) fresh = { ex, serie, strong: kind !== 'donnees' };
      }
    }
    seen.current = keys;
    if (!fresh) return;
    const { ex, serie, strong } = fresh;
    vibrateRecord(strong);
    // Hors du rendu en cours ; pas d'annulation : une frappe juste après ne doit pas perdre l'animation.
    window.setTimeout(() => {
      setBurst({ ex, serie });
    }, 0);
  }, [kinds, state]);

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => {
      setBurst(null);
    }, BURST_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [burst]);

  return burst;
}
