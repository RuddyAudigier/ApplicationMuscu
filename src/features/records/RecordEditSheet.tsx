import { useState } from 'react';
import { isoToShortFr } from '@/domain/dates';
import type { Exercise, Performance } from '@/domain/model';
import { formatDecimal, parseReps, parseRpe, parseWeight } from '@/domain/numbers';
import { variantLabel } from '@/domain/variants';
import { resolveVariant } from '@/domain/workout';
import { useRemovePerformances, useUpdatePerformances } from '@/data/queries';
import { variantKeyOf, variantsOf } from '@/features/workout';
import { Button, Field, Sheet, useConfirm, useToast } from '@/ui';
import styles from './Records.module.css';

const RPES = [6, 7, 8, 9, 10] as const;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export interface RecordEditSheetProps {
  /** Performance source de la ligne touchée ; `null` = feuille fermée. */
  perf: Performance | null;
  exercise: Exercise;
  onClose: () => void;
}

/** Modifier ou supprimer un record (la série enregistrée qui le porte). */
export function RecordEditSheet({ perf, exercise, onClose }: RecordEditSheetProps) {
  return (
    <Sheet open={perf !== null} onClose={onClose} title="Modifier le record">
      {perf && <RecordForm key={perf.id} perf={perf} exercise={exercise} onClose={onClose} />}
    </Sheet>
  );
}

/** Formulaire du record : correction de la série qui le porte, ou sa suppression après confirmation. */
function RecordForm({ perf, exercise, onClose }: { perf: Performance; exercise: Exercise; onClose: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const update = useUpdatePerformances();
  const remove = useRemovePerformances();
  const variants = variantsOf(exercise, exercise.id);
  const current = variants.find((v) => (perf.variantId !== null && v.id === perf.variantId) || v.name === perf.variantName);
  const [reps, setReps] = useState(String(perf.reps));
  const [kg, setKg] = useState(formatDecimal(perf.weight ?? 0));
  const [rpe, setRpe] = useState(parseRpe(perf.rpe) ?? 9);
  const [date, setDate] = useState(perf.performanceDate);
  const [variantKey, setVariantKey] = useState(current ? variantKeyOf(current) : perf.variantId ?? perf.variantName);
  const [tried, setTried] = useState(false);
  const busy = update.isPending || remove.isPending;

  const repsN = parseReps(reps);
  const repsError = repsN === null || repsN < 1 ? 'Reps ≥ 1' : undefined;
  const kgError = parseWeight(kg) === null ? 'Charge invalide' : undefined;
  const dateError = ISO.test(date) ? undefined : 'Date invalide';
  const options = variants.map((v) => ({ key: variantKeyOf(v), label: variantLabel(v.name) }));
  if (!options.some((o) => o.key === variantKey)) options.push({ key: variantKey, label: variantLabel(variantKey) });

  const save = async (): Promise<void> => {
    setTried(true);
    if (repsError || kgError || dateError) return;
    try {
      await update.mutateAsync([{
        id: perf.id,
        patch: {
          reps: repsN ?? perf.reps,
          weight: parseWeight(kg) ?? 0,
          rpe,
          ...resolveVariant(exercise, variantKey),
          performanceDate: date,
        },
      }]);
      toast.show('Record modifié.', 'success');
      onClose();
    } catch {
      toast.show('Impossible de modifier le record. Vérifie ta connexion puis réessaie.', 'error');
    }
  };

  const destroy = async (): Promise<void> => {
    const ok = await confirm({
      title: 'Supprimer ce record ?',
      message: perf.sessionName
        ? `La série ${String(perf.reps)} × ${formatDecimal(perf.weight ?? 0)} kg du ${isoToShortFr(perf.performanceDate)} (${perf.sessionName}) sera supprimée, aussi du compte rendu de cette séance.`
        : `La série ${String(perf.reps)} × ${formatDecimal(perf.weight ?? 0)} kg du ${isoToShortFr(perf.performanceDate)} sera supprimée.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    try {
      await remove.mutateAsync([perf.id]);
      toast.show('Record supprimé.', 'success');
      onClose();
    } catch {
      toast.show('Impossible de supprimer le record. Vérifie ta connexion puis réessaie.', 'error');
    }
  };

  return (
    <div className={styles.editForm}>
      <p className={styles.editSource}>
        {exercise.name} · {isoToShortFr(perf.performanceDate)}
        {perf.sessionName ? ` · ${perf.sessionName}` : ''}
      </p>
      <div className={styles.editGrid}>
        <Field
          label="Reps"
          inputMode="numeric"
          value={reps}
          error={tried ? repsError : undefined}
          onChange={(e) => {
            setReps(e.target.value);
          }}
        />
        <Field
          label="Poids (kg)"
          inputMode="decimal"
          value={kg}
          error={tried ? kgError : undefined}
          onChange={(e) => {
            setKg(e.target.value);
          }}
        />
        <Field
          as="select"
          label="RPE"
          value={String(rpe)}
          onChange={(e) => {
            setRpe(Number(e.target.value));
          }}
        >
          {RPES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </Field>
      </div>
      <Field
        label="Date"
        type="date"
        value={date}
        error={tried ? dateError : undefined}
        onChange={(e) => {
          setDate(e.target.value);
        }}
      />
      {options.length > 1 && (
        <Field
          as="select"
          label="Variante"
          value={variantKey}
          onChange={(e) => {
            setVariantKey(e.target.value);
          }}
        >
          {options.map((o) => (
            <option key={o.key} value={o.key}>{o.label}</option>
          ))}
        </Field>
      )}
      <Button variant="accent" size="lg" fullWidth loading={update.isPending} disabled={busy} onClick={() => void save()}>
        Enregistrer
      </Button>
      <Button variant="dangerGhost" fullWidth icon="trash" loading={remove.isPending} disabled={busy} onClick={() => void destroy()}>
        Supprimer ce record
      </Button>
    </div>
  );
}
