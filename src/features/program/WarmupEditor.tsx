import { useId, useState } from 'react';
import type { WarmupStep } from '@/domain/journal';
import { Button, Field, IconButton, SectionTitle } from '@/ui';
import styles from './SessionBuilder.module.css';

type Draft = Omit<WarmupStep, 'id'>;
const EMPTY: Draft = { name: '', block: '', dosage: '', note: '' };

/** Formulaire d'un exercice d'échauffement : nom, bloc, dosage, note (noms et blocs déjà utilisés proposés). */
function StepForm({
  initial, names, blocks, submitLabel, onSubmit, onCancel,
}: {
  initial: Draft; names: string[]; blocks: string[]; submitLabel: string;
  onSubmit: (d: Draft) => void; onCancel: () => void;
}) {
  const ids = useId();
  const [d, setD] = useState(initial);
  const [tried, setTried] = useState(false);
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => {
    setD((x) => ({ ...x, [k]: e.target.value }));
  };
  return (
    <div className={styles.stepForm}>
      <Field
        label="Exercice"
        placeholder="Ex. Dislocations élastique"
        list={`${ids}-names`}
        value={d.name}
        error={tried && d.name.trim() === '' ? 'Donne un nom à l’exercice.' : undefined}
        onChange={set('name')}
      />
      <datalist id={`${ids}-names`}>{names.map((n) => <option key={n} value={n} />)}</datalist>
      <div className={styles.stepGrid}>
        <Field label="Bloc" placeholder="Ex. Haut du corps" list={`${ids}-blocks`} value={d.block} onChange={set('block')} />
        <datalist id={`${ids}-blocks`}>{blocks.map((b) => <option key={b} value={b} />)}</datalist>
        <Field label="Dosage" placeholder="Ex. 2 × 12" value={d.dosage} onChange={set('dosage')} />
      </div>
      <Field label="Note" placeholder="Ex. amplitude progressive" value={d.note} onChange={set('note')} />
      <div className={styles.stepActions}>
        <Button variant="ghost" onClick={onCancel}>Annuler</Button>
        <Button
          variant="accent"
          onClick={() => {
            setTried(true);
            if (d.name.trim() !== '') onSubmit(d);
          }}
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}

/**
 * Échauffement d'une séance, construit comme la séance : exercices dans l'ordre, groupés par bloc,
 * chacun avec son dosage et sa note.
 */
export function WarmupEditor({
  steps, onChange, names, blocks,
}: {
  steps: WarmupStep[]; onChange: (steps: WarmupStep[]) => void; names: string[]; blocks: string[];
}) {
  const ids = useId();
  /** Index en modification, `'new'` = ajout, `null` = aucun formulaire. */
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  // Nouvel exercice : même bloc que le dernier, pour enchaîner un bloc rapidement.
  const lastBlock = steps[steps.length - 1]?.block ?? '';

  const move = (i: number, delta: -1 | 1) => {
    const next = [...steps];
    const a = next[i];
    const b = next[i + delta];
    if (!a || !b) return;
    next[i] = b;
    next[i + delta] = a;
    onChange(next);
  };

  return (
    <section className={styles.group} aria-labelledby={`${ids}-warmup`}>
      <SectionTitle level="eyebrow" as="h3" id={`${ids}-warmup`}>
        Échauffement ({steps.length})
      </SectionTitle>
      {steps.length === 0 && editing === null && (
        <p className={styles.muted}>Pas d’échauffement pour cette séance.</p>
      )}
      {steps.length > 0 && (
        <ol className={styles.items}>
          {steps.map((s, i) => (
            <li key={s.id} className={styles.step}>
              {s.block !== '' && s.block !== steps[i - 1]?.block && (
                <span className={styles.stepBlock}>{s.block}</span>
              )}
              {editing === i ? (
                <StepForm
                  initial={s}
                  names={names}
                  blocks={blocks}
                  submitLabel="Enregistrer"
                  onCancel={() => { setEditing(null); }}
                  onSubmit={(d) => {
                    onChange(steps.map((x, k) => (k === i ? { ...x, ...d } : x)));
                    setEditing(null);
                  }}
                />
              ) : (
                <div className={styles.stepRow}>
                  <button
                    type="button"
                    className={styles.stepMain}
                    aria-label={`Modifier ${s.name}`}
                    onClick={() => { setEditing(i); }}
                  >
                    <span className={styles.stepName}>{s.name}</span>
                    {s.dosage !== '' && <span className={styles.stepDosage}>{s.dosage}</span>}
                    {s.note !== '' && <span className={styles.muscles}>{s.note}</span>}
                  </button>
                  <IconButton icon="chevron" label={`Monter ${s.name}`} className={styles.up} disabled={i === 0} onClick={() => { move(i, -1); }} />
                  <IconButton icon="chevron" label={`Descendre ${s.name}`} className={styles.down} disabled={i === steps.length - 1} onClick={() => { move(i, 1); }} />
                  <IconButton icon="x" label={`Retirer ${s.name}`} onClick={() => { onChange(steps.filter((_, k) => k !== i)); }} />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      {editing === 'new' ? (
        <StepForm
          initial={{ ...EMPTY, block: lastBlock }}
          names={names}
          blocks={blocks}
          submitLabel="Ajouter"
          onCancel={() => { setEditing(null); }}
          onSubmit={(d) => {
            onChange([...steps, { id: crypto.randomUUID(), ...d }]);
            setEditing(null);
          }}
        />
      ) : (
        <Button variant="secondary" icon="plus" onClick={() => { setEditing('new'); }}>
          Ajouter à l’échauffement
        </Button>
      )}
    </section>
  );
}
