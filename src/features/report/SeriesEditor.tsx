import { useState } from 'react';
import type { Performance, Variant } from '@/domain/model';
import { formatDecimal, parseReps, parseRpe, parseWeight } from '@/domain/numbers';
import { variantLabel } from '@/domain/variants';
import { Button, Field } from '@/ui';
import { variantKeyOf as keyOf } from '@/features/workout';
import styles from './ReportScreen.module.css';

const RPES = [6, 7, 8, 9, 10] as const;

/** Série corrigée, prête à enregistrer. */
export interface SerieFix { reps: number; weight: number; rpe: number; variantKey: string }

interface Draft { reps: string; kg: string; rpe: number; variantKey: string }


/**
 * Correction des séries d'un exercice du compte rendu : reps, charge, RPE, variante.
 * `rows` : lignes enregistrées, dans l'ordre des séries du compte rendu.
 */
export function SeriesEditor({
  name,
  rows,
  variants,
  saving,
  onCancel,
  onSave,
}: {
  name: string;
  rows: Performance[];
  variants: Variant[];
  saving: boolean;
  onCancel: () => void;
  onSave: (fixes: SerieFix[]) => void;
}) {
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    rows.map((p) => {
      const known = variants.find((v) => (p.variantId !== null && v.id === p.variantId) || v.name === p.variantName);
      return {
        reps: String(p.reps),
        kg: formatDecimal(p.weight ?? 0),
        rpe: parseRpe(p.rpe) ?? 9,
        variantKey: known ? keyOf(known) : p.variantId ?? p.variantName,
      };
    }),
  );
  const [tried, setTried] = useState(false);
  const set = (i: number, patch: Partial<Draft>): void => {
    setDrafts((list) => list.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  };
  const repsError = (d: Draft): string | undefined => {
    const r = parseReps(d.reps);
    return r === null || r < 1 ? 'Reps ≥ 1' : undefined;
  };
  const kgError = (d: Draft): string | undefined => (parseWeight(d.kg) === null ? 'Charge invalide' : undefined);
  // Variante de la ligne absente de l'exercice (renommée, supprimée) : proposée telle quelle.
  const options = (d: Draft): { key: string; label: string }[] => {
    const list = variants.map((v) => ({ key: keyOf(v), label: variantLabel(v.name) }));
    return list.some((o) => o.key === d.variantKey) ? list : [...list, { key: d.variantKey, label: variantLabel(d.variantKey) }];
  };

  const save = (): void => {
    setTried(true);
    if (drafts.some((d) => repsError(d) || kgError(d))) return;
    onSave(drafts.map((d) => ({
      reps: parseReps(d.reps) ?? 0,
      weight: parseWeight(d.kg) ?? 0,
      rpe: d.rpe,
      variantKey: d.variantKey,
    })));
  };

  return (
    <div className={styles.editor}>
      <ul className={styles.editList} aria-label={`Corriger les séries — ${name}`}>
        {drafts.map((d, i) => (
          <li key={i} className={styles.editRow}>
            <span className={styles.n}>S{i + 1}</span>
            <Field
              label="Reps"
              inputMode="numeric"
              value={d.reps}
              error={tried ? repsError(d) : undefined}
              onChange={(e) => {
                set(i, { reps: e.target.value });
              }}
            />
            <Field
              label="Kg"
              inputMode="decimal"
              value={d.kg}
              error={tried ? kgError(d) : undefined}
              onChange={(e) => {
                set(i, { kg: e.target.value });
              }}
            />
            <Field
              as="select"
              label="RPE"
              value={String(d.rpe)}
              onChange={(e) => {
                set(i, { rpe: Number(e.target.value) });
              }}
            >
              {RPES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </Field>
            {(variants.length > 1 || options(d).length > 1) && (
              <Field
                as="select"
                label="Variante"
                className={styles.editVariant}
                value={d.variantKey}
                onChange={(e) => {
                  set(i, { variantKey: e.target.value });
                }}
              >
                {options(d).map((o) => (
                  <option key={o.key} value={o.key}>{o.label}</option>
                ))}
              </Field>
            )}
          </li>
        ))}
      </ul>
      <div className={styles.editActions}>
        <Button variant="ghost" disabled={saving} onClick={onCancel}>
          Annuler
        </Button>
        <Button variant="accent" loading={saving} disabled={saving} onClick={save}>
          Enregistrer les séries
        </Button>
      </div>
    </div>
  );
}
