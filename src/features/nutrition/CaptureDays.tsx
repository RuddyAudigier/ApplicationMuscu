import { useState, type ReactNode } from 'react';
import type { IsoDate } from '@/domain/model';
import { shortDayLabel, type CaptureDay, type NutritionCapture } from '@/domain/nutrition';
import { plural } from '@/domain/text';
import { cx, Sheet } from '@/ui';
import styles from './Nutrition.module.css';

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Une carte par jour avec ses captures en vignettes ; un toucher agrandit. Athlète : `renderActions`
 * ajoute les actions sous l'image agrandie, `todayExtra` une tuile « Ajouter » au jour d'aujourd'hui.
 */
export function CaptureDays({ days, today, todayExtra, renderActions }: {
  days: CaptureDay[];
  today: IsoDate;
  todayExtra?: ReactNode;
  renderActions?: (capture: NutritionCapture, close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState<NutritionCapture | null>(null);
  const close = () => { setOpen(null); };
  const mine = renderActions !== undefined;
  return (
    <>
      <ul className={styles.days}>
        {days.map(({ day, captures }) => {
          const isToday = day === today;
          const label = shortDayLabel(day);
          const extra = isToday ? todayExtra : null;
          return (
            <li key={day} className={styles.day}>
              <div className={styles.dayHead}>
                <h2 className={cx(styles.dayTitle, mine && isToday && styles.dayToday)}>
                  {!isToday ? capitalize(label) : mine ? `Aujourd’hui · ${label}` : `${capitalize(label)} · aujourd’hui`}
                </h2>
                {captures.length > 0 && <span className={styles.muted}>{plural(captures.length, 'capture', 'captures')}</span>}
              </div>
              {captures.length === 0 && !extra ? (
                <p className={styles.nothing}>{isToday ? 'Rien ajouté pour l’instant.' : 'Rien ajouté ce jour-là.'}</p>
              ) : (
                <div className={styles.grid}>
                  {captures.map((c, i) => {
                    const name = `Capture ${String(i + 1)} sur ${String(captures.length)}, ${label}`;
                    return (
                      <button key={c.id} type="button" className={styles.thumb} aria-label={`Agrandir : ${name}`} onClick={() => { setOpen(c); }}>
                        {c.url ? <img src={c.url} alt="" loading="lazy" decoding="async" /> : <span className={styles.lost}>Image indisponible</span>}
                      </button>
                    );
                  })}
                  {extra}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Sheet open={open !== null} onClose={close} title={open ? `Capture · ${shortDayLabel(open.day)}` : ''}>
        {open && (
          <div className={styles.viewer}>
            {open.url ? <img src={open.url} alt={`Capture nutrition, ${shortDayLabel(open.day)}`} /> : <p className={styles.nothing}>Image indisponible.</p>}
            {renderActions?.(open, close)}
          </div>
        )}
      </Sheet>
    </>
  );
}
