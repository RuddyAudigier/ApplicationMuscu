import { useExercises, usePerformances } from '@/data/queries';
import { CsvImportSheet, SheetsExportSheet } from '@/features/records';

/** Google Sheets depuis les réglages : adresse du script et envoi manuel, une fois les records chargés. */
export function SheetsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const exercises = useExercises();
  const perfs = usePerformances();
  return (
    <SheetsExportSheet
      open={open}
      onClose={onClose}
      exercises={exercises.data ?? []}
      perfs={perfs.data ?? []}
      ready={exercises.isSuccess && perfs.isSuccess}
    />
  );
}

/** Import Excel / CSV depuis les réglages (lignes rattachées aux exercices de la bibliothèque). */
export function ImportPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const exercises = useExercises();
  return <CsvImportSheet open={open} onClose={onClose} exercises={exercises.data ?? []} exercisesStatus={exercises.status} />;
}
