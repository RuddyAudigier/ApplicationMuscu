import { useEffect, useState } from 'react';
import { playRestAlert } from '@/platform/restAlert';
import { cx } from '@/ui';
import { formatRest, REST_STEP, type Rest } from './restTimer';
import styles from './RestBar.module.css';

/** « Repos terminé » reste affiché ce temps-là. */
const DONE_MS = 6000;
/** Retour dans l'app bien après la fin : pas d'alerte en retard. */
const LATE_MS = 2000;

/** Compte à rebours du repos, collé en haut de l'écran : −15 s, +15 s, passer. */
export function RestBar({ rest, onAdjust, onStop }: { rest: Rest; onAdjust: (seconds: number) => void; onStop: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const done = left === 0;

  useEffect(() => {
    const tick = window.setInterval(() => { setNow(Date.now()); }, 250);
    return () => { window.clearInterval(tick); };
  }, []);
  useEffect(() => {
    if (!done) return;
    if (Date.now() - rest.endsAt < LATE_MS) playRestAlert();
    const timer = window.setTimeout(onStop, DONE_MS);
    return () => { window.clearTimeout(timer); };
  }, [done, rest.endsAt, onStop]);

  return (
    <section className={cx(styles.bar, done && styles.done)} aria-label="Repos">
      <span className={styles.fill} style={{ transform: `scaleX(${String(Math.min(1, (left * 1000) / rest.total))})` }} aria-hidden="true" />
      <span className={styles.text}>
        <span className={styles.label} role="status">{done ? 'Repos terminé' : 'Repos'}</span>
        {!done && <span className={styles.time} role="timer">{formatRest(left)}</span>}
      </span>
      <span className={styles.actions}>
        {!done && (
          <>
            <button type="button" className={styles.btn} aria-label="Retirer 15 secondes" onClick={() => { onAdjust(-REST_STEP); }}>−15</button>
            <button type="button" className={styles.btn} aria-label="Ajouter 15 secondes" onClick={() => { onAdjust(REST_STEP); }}>+15</button>
          </>
        )}
        <button type="button" className={styles.btn} onClick={onStop}>{done ? 'OK' : 'Passer'}</button>
      </span>
    </section>
  );
}
