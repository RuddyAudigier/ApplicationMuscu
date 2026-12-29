import { useEffect, useId, useState } from 'react';
import { useJournal } from '@/data/queries';
import {
  ALL_VARIANTS,
  setSetup,
  setSetups,
  setupFor,
  setupText,
  setVariantCoachNote,
  type Journal,
  type Setups,
} from '@/domain/journal';
import type { Exercise, Id, Variant } from '@/domain/model';
import { variantLabel } from '@/domain/variants';
import { useJournalSync, variantKeyOf, variantsOf } from '@/features/workout';
import { Field, Icon, SectionTitle, useToast } from '@/ui';
import { CoachNotesField } from './CoachNotesField';
import styles from './ExerciseDetailScreen.module.css';

/** Texte par variante rangé dans le journal : réglage ou remarque du coach. */
interface VariantTextKind {
  label: (variant: string) => string;
  placeholder: string;
  error: string;
  /** Nom accessible d'une pastille d'ajout, suivi du nom de la variante. */
  addAria: string;
  /** Petit titre au-dessus des pastilles d'ajout. */
  addTitle: string;
  read: (j: Journal | null | undefined) => Setups;
  write: (j: Journal, exerciseId: Id, variantKey: string, text: string) => Journal;
}

const SETUP: VariantTextKind = {
  label: (v) => `Réglage — ${v}`,
  placeholder: 'Une ligne par réglage : poulie à 9…',
  error: 'Réglage non enregistré : vérifie ta connexion.',
  addAria: 'Ajouter un réglage pour',
  addTitle: 'Réglage propre à une variante',
  read: (j) => j?.setups ?? {},
  write: setSetup,
};

const COACH: VariantTextKind = {
  label: (v) => `Remarques du coach — ${v}`,
  placeholder: 'Consignes propres à cette variante',
  error: 'Remarque du coach non enregistrée : vérifie ta connexion.',
  addAria: 'Ajouter une remarque du coach pour',
  addTitle: 'Remarque propre à une variante',
  read: (j) => j?.coachNotes ?? {},
  write: setVariantCoachNote,
};

interface JournalTextFieldProps {
  label: string;
  hint?: string;
  placeholder: string;
  initial: string;
  /** Journal mis à jour avec le texte saisi (déjà débarrassé de ses espaces de bord). */
  write: (j: Journal, text: string) => Journal;
  error: string;
  /** Champ qui vient d'être ajouté par une pastille : il prend le focus. */
  focusOnMount?: boolean;
}

/** Champ de texte rangé dans le journal, enregistré à la sortie du champ s'il a changé. */
function JournalTextField({ label, hint, placeholder, initial, write, error, focusOnMount = false }: JournalTextFieldProps) {
  const toast = useToast();
  const syncJournal = useJournalSync();
  const id = useId();
  const [saved, setSaved] = useState(initial);
  const [text, setText] = useState(initial);
  useEffect(() => {
    if (focusOnMount) document.getElementById(id)?.focus();
  }, [focusOnMount, id]);
  return (
    <Field
      as="textarea"
      rows={2}
      id={id}
      label={label}
      hint={hint}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
      }}
      onBlur={() => {
        const value = text.trim();
        if (value === saved) return;
        void syncJournal((j) => write(j, value)).then((ok) => {
          if (ok) setSaved(value);
          else toast.show(error, 'error');
        });
      }}
    />
  );
}

interface VariantFieldsProps {
  kind: VariantTextKind;
  exercise: Exercise;
  variants: Variant[];
  values: Setups;
  /** Pastilles « + Pause » pour ajouter un texte propre à une variante (pas avec une seule variante). */
  canAdd: boolean;
}

/**
 * Textes propres à une variante : un champ par variante qui en a un, puis des pastilles pour en
 * ajouter. Un champ ouvert reste visible pendant la visite, même vidé (pas de saut sous le doigt).
 */
function VariantFields({ kind, exercise, variants, values, canAdd }: VariantFieldsProps) {
  const [open, setOpen] = useState<string[]>(() =>
    variants.map(variantKeyOf).filter((key) => setupFor(values, exercise.id, key) !== ''),
  );
  const [added, setAdded] = useState<string | null>(null);
  const shown = variants.filter((v) => open.includes(variantKeyOf(v)));
  const others = canAdd ? variants.filter((v) => !open.includes(variantKeyOf(v))) : [];
  return (
    <>
      {shown.map((v) => {
        const key = variantKeyOf(v);
        return (
          <JournalTextField
            key={key}
            label={kind.label(variantLabel(v.name))}
            placeholder={kind.placeholder}
            initial={setupFor(values, exercise.id, key)}
            write={(j, text) => kind.write(j, exercise.id, key, text)}
            error={kind.error}
            focusOnMount={added === key}
          />
        );
      })}
      {others.length > 0 && (
        <div className={styles.addVariants}>
          <span className={styles.addVariantsTitle}>{kind.addTitle}</span>
          {others.map((v) => {
            const key = variantKeyOf(v);
            const name = variantLabel(v.name);
            return (
              <button
                key={key}
                type="button"
                className={styles.addVariant}
                aria-label={`${kind.addAria} ${name}`}
                onClick={() => {
                  setOpen([...open, key]);
                  setAdded(key);
                }}
              >
                <Icon name="plus" size={14} />
                {name}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

/**
 * Remarques de standardisation (« banc cran 3 ») : le réglage commun à toutes les variantes, puis
 * ceux propres à une variante. Une seule variante : un seul champ, l'ancien réglage de la variante
 * y est repris et devient commun à l'enregistrement.
 */
export function SetupNotesSection({ exercise }: { exercise: Exercise }) {
  const journal = useJournal();
  const titleId = useId();
  if (!journal.isSuccess) return null;
  const values = SETUP.read(journal.data);
  const variants = variantsOf(exercise, exercise.id);
  const only = variants.length === 1 ? variants[0] : undefined;
  return (
    <section className={styles.notesBlock} aria-labelledby={titleId}>
      <SectionTitle id={titleId} level="eyebrow">Réglages</SectionTitle>
      {only ? (
        <JournalTextField
          label="Réglage"
          hint="Affiché en séance sous le nom de l’exercice."
          placeholder="Une ligne par réglage : banc cran 3, poulie à 9…"
          initial={setupText(values, exercise.id, variantKeyOf(only))}
          write={(j, text) => setSetups(j, exercise.id, text, variantKeyOf(only), '')}
          error={SETUP.error}
        />
      ) : (
        <>
          <JournalTextField
            label="Réglage — toutes les variantes"
            hint="Affiché en séance avant le réglage de la variante."
            placeholder="Une ligne par réglage : banc cran 3, rack à 8…"
            initial={setupFor(values, exercise.id, ALL_VARIANTS)}
            write={(j, text) => setSetup(j, exercise.id, ALL_VARIANTS, text)}
            error={SETUP.error}
          />
          <VariantFields kind={SETUP} exercise={exercise} variants={variants} values={values} canAdd />
        </>
      )}
    </section>
  );
}

/**
 * Remarques du coach : la générale (toutes les variantes, sur l'exercice) puis celles propres à une
 * variante, fusionnées en séance. `heading` : petit titre de section (fiche exercice).
 */
export function CoachNotesSection({ exercise, heading = true }: { exercise: Exercise; heading?: boolean }) {
  const journal = useJournal();
  const titleId = useId();
  const variants = variantsOf(exercise, exercise.id);
  const many = variants.length > 1;
  return (
    <section className={styles.notesBlock} aria-labelledby={heading ? titleId : undefined}>
      {heading && <SectionTitle id={titleId} level="eyebrow">Remarques du coach</SectionTitle>}
      <CoachNotesField
        exercise={exercise}
        label={many ? 'Remarques du coach — toutes les variantes' : 'Remarques du coach'}
        hint={many ? 'Affichées en séance, avant celles de la variante.' : 'Affichées en séance sous le nom de l’exercice.'}
      />
      {journal.isSuccess && (
        <VariantFields kind={COACH} exercise={exercise} variants={variants} values={COACH.read(journal.data)} canAdd={many} />
      )}
    </section>
  );
}
