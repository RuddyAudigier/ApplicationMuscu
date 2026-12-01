import { dayShort, formatSleepDuration, nightLabel, AXIS_SPAN, type Night, type NightBar } from '@/domain/sleep';
import type { IsoDate } from '@/domain/model';
import { cx } from '@/ui';
import styles from './Sleep.module.css';

const TICKS = ['20 h', '0 h', '4 h', '8 h', '12 h'];
const pct = (m: number): string => `${String((m / AXIS_SPAN) * 100)}%`;

/** Une barre par nuit sur l'axe 20 h → 12 h ; nuits manquantes en pointillé, siestes en « +35 min ». */
export function SleepChart({ bars, sleep, label }: { bars: NightBar[]; sleep: Record<IsoDate, Night>; label: string }) {
  return (
    <figure className={styles.chart} aria-label={label}>
      <div className={styles.axis} aria-hidden="true">
        {TICKS.map((t) => <span key={t}>{t}</span>)}
      </div>
      <ul className={styles.bars}>
        {bars.map((b) => {
          const n = sleep[b.date];
          const nap = b.napMinutes > 0 ? `+${formatSleepDuration(b.napMinutes)}` : '';
          const said = b.bar && n
            ? `${nightLabel(b.date)} : ${n.bed} → ${n.wake}, ${formatSleepDuration(b.bar.minutes)}${nap ? `, sieste ${nap}` : ''}`
            : `${nightLabel(b.date)} : non remplie${nap ? `, sieste ${nap}` : ''}`;
          return (
            <li key={b.date} className={styles.barRow}>
              <span className="visually-hidden">{said}</span>
              <span className={styles.barDay} aria-hidden="true">{dayShort(b.date)}</span>
              <span className={cx(styles.track, !b.bar && styles.trackEmpty)} aria-hidden="true">
                {b.bar && (
                  <span
                    className={cx(styles.bar, styles[b.bar.tone])}
                    style={{ left: pct(b.bar.from), width: pct(Math.max(8, b.bar.to - b.bar.from)) }}
                  />
                )}
              </span>
              <span className={styles.barValue} aria-hidden="true">
                {b.bar ? formatSleepDuration(b.bar.minutes) : '—'}
                {nap && <span className={styles.nap}> {nap}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
