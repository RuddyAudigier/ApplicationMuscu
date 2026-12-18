import { useState } from 'react';
import { useJournal } from '@/data/queries';
import { setSetup, setupFor, setVariantCoachNote, type Journal, type Setups } from '@/domain/journal';
import type { Exercise, Id, Variant } from '@/domain/model';
import { variantLabel } from '@/domain/variants';
import { useJournalSync, variantKeyOf, variantsOf } from '@/features/workout';
import { Field, SectionTitle, useToast } from '@/ui';
import styles from './ExerciseDetailScreen.module.css';

/** Texte par variante rangé dans le journal : réglage ou remarque du coach. */
interface VariantTextKind {
  id: string;
  title: string;
  label: (variant: string) => string;
  placeholder: string;
  error: string;
  multiline: boolean;
  read: (j: Journal | null | undefined) => Setups;
  write: (j: Journal, exerciseId: Id, variantKey: string, text: string) => Journal;
}

const SETUP: VariantTextKind = {
  id: 'setup-notes',
  title: 'Réglages par variante',
  label: (v) => `Réglage — ${v}`,
  placeholder: 'Une ligne par réglage : banc cran 3, poulie à 9…',
  error: 'Réglage non enregistré : vérifie ta connexion.',
  multiline: true,
  read: (j) => j?.setups ?? {},
  write: setSetup,
};

const COACH: VariantTextKind = {
  id: 'coach-variant-notes',
  title: 'Remarques du coach par variante',
  label: (v) => `Remarques du coach — ${v}`,
  placeholder: 'Consignes propres à cette variante',
  error: 'Remarque du coach non enregistrée : vérifie ta connexion.',
  multiline: true,
  read: (j) => j?.coachNotes ?? {},
  write: setVariantCoachNote,
};

/** Champ de texte d'une variante (réglage ou remarque du coach), enregistré à la sortie du champ. */
function VariantTextField(
  { kind, exercise, variant, values }: { kind: VariantTextKind; exercise: Exercise; variant: Variant; values: Setups },
) {
  const toast = useToast();
  const syncJournal = useJournalSync();
  const key = variantKeyOf(variant);
  const [saved, setSaved] = useState(() => setupFor(values, exercise.id, key));
  const [text, setText] = useState(saved);
  return (
    <Field
      {...(kind.multiline ? { as: 'textarea' as const, rows: 2 } : {})}
      label={kind.label(variantLabel(variant.name))}
      value={text}
      placeholder={kind.placeholder}
      onChange={(e: { target: { value: string } }) => {
        setText(e.target.value);
      }}
      onBlur={() => {
        const value = text.trim();
        if (value === saved) return;
        void syncJournal((j) => kind.write(j, exercise.id, key, value)).then((ok) => {
          if (ok) setSaved(value);
          else toast.show(kind.error, 'error');
        });
      }}
    />
  );
}

/** Un champ de texte par variante de l'exercice, pour un type de texte donné. */
function VariantTextSection({ kind, exercise }: { kind: VariantTextKind; exercise: Exercise }) {
  const journal = useJournal();
  if (!journal.isSuccess) return null;
  const values = kind.read(journal.data);
  return (
    <section className={styles.notesBlock} aria-labelledby={kind.id}>
      <SectionTitle id={kind.id} level="eyebrow">{kind.title}</SectionTitle>
      {variantsOf(exercise, exercise.id).map((v) => (
        <VariantTextField key={variantKeyOf(v)} kind={kind} exercise={exercise} variant={v} values={values} />
      ))}
    </section>
  );
}

/** Remarques de standardisation : un réglage par variante, affiché en séance sous le nom de l'exercice. */
export function SetupNotesSection({ exercise }: { exercise: Exercise }) {
  return <VariantTextSection kind={SETUP} exercise={exercise} />;
}

/** Remarques du coach propres à chaque variante, fusionnées en séance avec la remarque générale. */
export function CoachVariantNotesSection({ exercise }: { exercise: Exercise }) {
  return <VariantTextSection kind={COACH} exercise={exercise} />;
}
