import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useAppPath } from '@/data/queries';
import type { CycleState, IsoDate, Performance } from '@/domain/model';
import { plural } from '@/domain/text';
import { cx, IconButton, SectionTitle } from '@/ui';
import { monthGrid } from './homeLogic';
import styles from './HomeScreen.module.css';

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const INITIALS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export interface MonthCalendarProps {
  perfs: Performance[];
  cycleState: CycleState;
  today: string;
  /** Titre de la section (« Ce mois-ci » sur l'accueil). */
  title?: string;
  /** Séances manquées de la semaine, marquées d'un rond orange (fiche d'un athlète, côté coach). */
  missed?: IsoDate[];
}

/** Calendrier du mois : jours d'entraînement, cycle de chaque jour, lien vers le compte rendu. */
export function MonthCalendar({ perfs, cycleState, today, title = 'Ce mois-ci', missed }: MonthCalendarProps) {
  const id = useId();
  const appPath = useAppPath();
  const [shown, setShown] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }));
  const { year, month } = shown;
  const grid = useMemo(() => monthGrid(year, month, perfs, cycleState, today), [year, month, perfs, cycleState, today]);
  const step = (delta: number): void => {
    const d = new Date(year, month - 1 + delta, 1);
    setShown({ year: d.getFullYear(), month: d.getMonth() + 1 });
  };
  const name = MONTHS[month - 1] ?? '';
  return (
    <section className={styles.calendar} aria-labelledby={id}>
      <div className={styles.calHead}>
        <div className={styles.calTitles}>
          <SectionTitle id={id}>{title}</SectionTitle>
          <span className={styles.calMonth}>{name} {year}</span>
        </div>
        <div className={styles.calNav}>
          <IconButton icon="back" label="Mois précédent" onClick={() => { step(-1); }} />
          <IconButton icon="chevron" label="Mois suivant" onClick={() => { step(1); }} />
        </div>
      </div>
      <div className={styles.calGrid}>
        {INITIALS.map((l, i) => (
          <span key={i} className={styles.calDow} aria-hidden="true">{l}</span>
        ))}
        {grid.weeks.flat().map((cell, i) => {
          if (!cell) return <span key={i} />;
          const day = Number(cell.date.slice(8, 10));
          const isMissed = !cell.trained && (missed?.includes(cell.date) ?? false);
          const label = `${String(day)} ${name}${cell.trained ? ` : séance (cycle ${cell.cycle})` : isMissed ? ' : séance manquée' : ''}`;
          const content = (
            <>
              <span className="visually-hidden">{cell.trained ? `${label}, voir le compte rendu` : label}</span>
              <span className={styles.calNum} aria-hidden="true">{day}</span>
            </>
          );
          const data = {
            'data-trained': cell.trained || undefined,
            'data-missed': isMissed || undefined,
            'data-cycle': cell.cycle,
            'data-today': cell.isToday || undefined,
          };
          // Jour avec séance : un toucher ouvre son compte rendu.
          return cell.trained ? (
            <Link key={i} to={appPath(`/report?date=${cell.date}`)} className={cx(styles.calDay, styles.calLink)} {...data}>
              {content}
            </Link>
          ) : (
            <span key={i} className={styles.calDay} {...data}>
              {content}
            </span>
          );
        })}
      </div>
      <div className={styles.calFoot}>
        <p className={styles.calTotal}>{plural(grid.sessions, 'séance', 'séances')}</p>
        <p className={styles.calLegend} aria-hidden="true">
          <span className={styles.legendA}>Cycle A</span>
          <span className={styles.legendB}>Cycle B</span>
          {missed && missed.length > 0 && <span className={styles.legendMissed}>Manquée</span>}
        </p>
      </div>
    </section>
  );
}
