import { useState } from 'react';
import { Link } from 'react-router';
import { useJournal } from '@/data/queries';
import type { CycleState, IsoDate } from '@/domain/model';
import {
  defaultNight,
  formatSleepDuration,
  freshSleepPeriod,
  missingNights,
  nightLabel,
  nightMinutes,
  periodLabel,
} from '@/domain/sleep';
import { Button, Icon } from '@/ui';
import { EntryForm, EntrySheet, type EntryKind, type EntryOrigin, type EntryValue } from './SleepEntry';
import styles from './Sleep.module.css';

interface Open { kind: EntryKind; initial: EntryValue; origin: EntryOrigin | null }

/**
 * Accueil : saisie de la nuit (formulaire tant que la nuit d'aujourd'hui manque), nuits oubliées,
 * sieste, accès à l'écran Sommeil et bilan A + B mis en avant au retour en A.
 */
export function SleepHomeCard({ today, cycleState }: { today: IsoDate; cycleState: CycleState | null }) {
  const journal = useJournal();
  const [open, setOpen] = useState<Open | null>(null);
  if (!journal.isSuccess) return null;
  const sleep = journal.data?.sleep ?? {};
  const preset = defaultNight(sleep);
  const tonight = sleep[today];
  const missing = missingNights(sleep, today);
  const fresh = cycleState ? freshSleepPeriod(cycleState, today) : null;
  const nightValue = (date: IsoDate): EntryValue => {
    const n = sleep[date];
    return { date, from: n?.bed ?? preset.bed, to: n?.wake ?? preset.wake };
  };
  const minutes = tonight ? nightMinutes(tonight) : null;

  return (
    <section className={styles.homeCard} aria-labelledby="home-sleep">
      <div className={styles.homeHead}>
        <h2 id="home-sleep" className={styles.homeTitle}>Ta nuit</h2>
        <Link to="/sommeil" className={styles.homeLink}>
          Mon sommeil <Icon name="chevron" size={16} />
        </Link>
      </div>

      {missing.length > 0 && (
        <button
          type="button"
          className={styles.missing}
          onClick={() => {
            const date = missing[0] ?? today;
            setOpen({ kind: 'night', initial: nightValue(date), origin: null });
          }}
        >
          <span className={styles.missingDot} aria-hidden="true" />
          {missing.length > 1
            ? `${String(missing.length)} nuits non remplies`
            : `${nightLabel(missing[0] ?? today)} non remplie`}
        </button>
      )}

      {tonight && minutes !== null ? (
        <p className={styles.homeDone}>
          <span>
            Nuit : <strong>{formatSleepDuration(minutes)}</strong>
            <span className={styles.muted}> · {tonight.bed} → {tonight.wake}</span>
          </span>
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => {
              setOpen({ kind: 'night', initial: nightValue(today), origin: { kind: 'night', date: today } });
            }}
          >
            Modifier
          </button>
        </p>
      ) : (
        <EntryForm key={`${preset.bed}-${preset.wake}`} kind="night" initial={nightValue(today)} compact />
      )}

      <Button
        variant="secondary"
        icon="plus"
        onClick={() => {
          setOpen({ kind: 'nap', initial: { date: today, from: '13:30', to: '14:00' }, origin: null });
        }}
      >
        Ajouter une sieste
      </Button>

      {fresh && (
        <Link to={`/sommeil/bilan?debut=${fresh.start}`} className={styles.freshReview}>
          <span className={styles.freshTitles}>
            <span className={styles.freshKicker}>Retour en A · {periodLabel(fresh)}</span>
            <span className={styles.freshName}>Bilan sommeil A + B prêt</span>
          </span>
          <Icon name="chevron" size={18} />
        </Link>
      )}

      {open && (
        <EntrySheet
          kind={open.kind}
          initial={open.initial}
          origin={open.origin}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </section>
  );
}
