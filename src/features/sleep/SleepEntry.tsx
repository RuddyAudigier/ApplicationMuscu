import { useState } from 'react';
import { todayIso } from '@/domain/dates';
import type { IsoDate } from '@/domain/model';
import {
  deleteNap,
  deleteNight,
  formatSleepDuration,
  napError,
  napMinutes,
  nightError,
  nightMinutes,
  setNap,
  setNight,
} from '@/domain/sleep';
import { useJournalSync } from '@/features/workout';
import { Button, Field, Sheet, useToast } from '@/ui';
import styles from './Sleep.module.css';

export type EntryKind = 'night' | 'nap';

/** Saisie en cours : date (réveil pour une nuit, jour pour une sieste) + deux heures « HH:MM ». */
export interface EntryValue { date: IsoDate; from: string; to: string }

/** Entrée existante modifiée (sinon ajout). */
export type EntryOrigin = { kind: 'night'; date: IsoDate } | { kind: 'nap'; date: IsoDate; index: number };

const LABELS: Record<EntryKind, { date: string; from: string; to: string; saved: string; error: string; removed: string }> = {
  night: {
    date: 'Date du réveil', from: 'Coucher', to: 'Lever',
    saved: 'Nuit enregistrée.', error: 'Nuit non enregistrée : vérifie ta connexion.', removed: 'Nuit supprimée.',
  },
  nap: {
    date: 'Jour de la sieste', from: 'Début', to: 'Fin',
    saved: 'Sieste enregistrée.', error: 'Sieste non enregistrée : vérifie ta connexion.', removed: 'Sieste supprimée.',
  },
};

const minutesOf = (kind: EntryKind, v: EntryValue): number | null =>
  kind === 'night' ? nightMinutes({ bed: v.from, wake: v.to }) : napMinutes({ start: v.from, end: v.to });

const errorOf = (kind: EntryKind, v: EntryValue): string | null =>
  kind === 'night' ? nightError({ bed: v.from, wake: v.to }) : napError({ start: v.from, end: v.to });

/** Formulaire nuit ou sieste : date modifiable, deux heures, durée calculée en direct. */
export function EntryForm({
  kind, initial, origin = null, onDone, compact = false,
}: {
  kind: EntryKind; initial: EntryValue; origin?: EntryOrigin | null; onDone?: () => void; compact?: boolean;
}) {
  const toast = useToast();
  const syncJournal = useJournalSync();
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const today = todayIso();
  const l = LABELS[kind];
  const minutes = minutesOf(kind, value);
  const error = errorOf(kind, value);
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(value.date) && value.date <= today;

  const save = async (): Promise<void> => {
    setTried(true);
    if (error !== null || !dateOk || saving) return;
    setSaving(true);
    const ok = await syncJournal((j) =>
      kind === 'night'
        ? setNight(j, value.date, { bed: value.from, wake: value.to }, today, origin?.date ?? null)
        : setNap(j, value.date, { start: value.from, end: value.to }, today, origin?.kind === 'nap' ? origin : null),
    );
    setSaving(false);
    if (!ok) {
      toast.show(l.error, 'error');
      return;
    }
    toast.show(l.saved, 'success');
    onDone?.();
  };

  const remove = async (): Promise<void> => {
    if (!origin || saving) return;
    setSaving(true);
    const ok = await syncJournal((j) =>
      origin.kind === 'night' ? deleteNight(j, origin.date) : deleteNap(j, origin.date, origin.index),
    );
    setSaving(false);
    if (!ok) {
      toast.show(l.error, 'error');
      return;
    }
    toast.show(l.removed, 'success');
    onDone?.();
  };

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <Field
        type="date"
        label={l.date}
        value={value.date}
        max={today}
        error={tried && !dateOk ? 'Choisis une date passée ou aujourd’hui.' : undefined}
        onChange={(e) => {
          setValue((v) => ({ ...v, date: e.target.value }));
        }}
      />
      <div className={styles.times}>
        <Field
          type="time"
          label={l.from}
          value={value.from}
          onChange={(e) => {
            setValue((v) => ({ ...v, from: e.target.value }));
          }}
        />
        <Field
          type="time"
          label={l.to}
          value={value.to}
          onChange={(e) => {
            setValue((v) => ({ ...v, to: e.target.value }));
          }}
        />
      </div>
      <p className={styles.duration} role="status">
        {error !== null && (tried || minutes !== null) ? (
          <span className={styles.error}>{error}</span>
        ) : minutes !== null ? (
          <>Durée : <strong>{formatSleepDuration(minutes)}</strong></>
        ) : null}
      </p>
      <Button type="submit" variant="accent" fullWidth={!compact} loading={saving}>
        Enregistrer
      </Button>
      {origin && (
        <Button
          variant="ghost"
          icon="trash"
          fullWidth
          disabled={saving}
          onClick={() => {
            void remove();
          }}
        >
          Supprimer
        </Button>
      )}
    </form>
  );
}

/** Feuille de saisie (ajout ou modification) d'une nuit ou d'une sieste. */
export function EntrySheet({
  kind, initial, origin = null, onClose,
}: {
  kind: EntryKind; initial: EntryValue; origin?: EntryOrigin | null; onClose: () => void;
}) {
  const title = `${origin ? 'Modifier' : 'Ajouter'} ${kind === 'night' ? 'une nuit' : 'une sieste'}`;
  return (
    <Sheet open onClose={onClose} title={title}>
      <EntryForm kind={kind} initial={initial} origin={origin} onDone={onClose} />
    </Sheet>
  );
}
