import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAddPerformances, useJournal } from '@/data/queries';
import { logFromWorkout, upsertLog } from '@/domain/journal';
import type { Exercise, Performance, PerformanceInput } from '@/domain/model';
import { buildReport } from '@/domain/report';
import { sheetPayload } from '@/domain/sheetExport';
import { plural } from '@/domain/text';
import { toPerformanceInputs } from '@/domain/workout';
import { sendToSavedSheet } from '@/platform/googleSheets';
import { useConfirm, useToast } from '@/ui';
import { loadLastReport, saveActiveWorkout, saveLastReport } from './storage';
import { JOURNAL_NOT_SYNCED_MESSAGE, useJournalSync } from './useJournalSync';
import { useWorkout } from './WorkoutContext';

const QUEUED_MESSAGE =
  'Connexion instable… Ta séance est gardée sur cet appareil et sera envoyée au retour du réseau.';
const SHEETS_ERROR_MESSAGE =
  'Google Sheets non mis à jour (réseau ou adresse du script). Renvoie depuis Réglages, Google Sheets.';
const DATA_NOT_READY_MESSAGE = 'Données pas encore chargées : réessaie dans un instant.';
const ERROR_MESSAGE =
  'Enregistrement impossible. Ta séance est conservée sur cet appareil : réessaie « Terminer ».';
export const DATA_ERROR_MESSAGE =
  'Impossible de charger tes exercices ou ton historique : la séance ne peut pas encore être terminée.';

interface FinishData {
  exercises: Exercise[];
  /** Historique d'avant la séance. */
  perfs: Performance[];
  /** Exercices et historique réellement lus (jamais de compte rendu sur des listes de repli vides). */
  dataReady: boolean;
  dataError: boolean;
}

/** Fin de séance : confirmations, compte rendu, envoi des séries (ou file hors ligne), Google Sheets et journal. */
export function useFinishWorkout({ exercises, perfs, dataReady, dataError }: FinishData): { finishing: boolean; finish: () => Promise<void> } {
  const { state, stopPersisting } = useWorkout();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const addPerformances = useAddPerformances();
  const journalQuery = useJournal();
  const syncJournal = useJournalSync();
  const [finishing, setFinishing] = useState(false);

  const finish = async (): Promise<void> => {
    if (!dataReady) {
      toast.show(dataError ? DATA_ERROR_MESSAGE : DATA_NOT_READY_MESSAGE, 'error');
      return;
    }
    const inputs = toPerformanceInputs(state, exercises);
    if (inputs.length === 0) {
      const ok = await confirm({
        title: 'Quitter la séance ?',
        message: 'Aucune série validée : rien ne sera enregistré.',
        confirmLabel: 'Quitter',
        danger: true,
      });
      if (!ok) return;
      stopPersisting();
      saveActiveWorkout(null);
      void navigate('/');
      return;
    }
    const left = state.exercises.reduce(
      (n, e) => n + (e.stoppedEarly ? 0 : e.series.filter((s) => !s.validated).length),
      0,
    );
    if (left > 0) {
      const ok = await confirm({
        title: 'Terminer la séance ?',
        message: `${plural(left, 'série')} non validée${left > 1 ? 's' : ''} ne ${left > 1 ? 'seront' : 'sera'} pas enregistrée${left > 1 ? 's' : ''}.`,
        confirmLabel: 'Terminer',
      });
      if (!ok) return;
    }
    setFinishing(true);
    const previousReport = loadLastReport();
    try {
      // Historique lu AVANT l'envoi : il ne contient pas encore les séries de cette séance.
      const logId = crypto.randomUUID();
      const report = buildReport(state, perfs, exercises, new Date(), journalQuery.data?.setups);
      saveLastReport({ ...report, logId });
      const result = await addPerformances.mutateAsync(inputs);
      stopPersisting();
      saveActiveWorkout(null);
      if (result.queued) toast.show(QUEUED_MESSAGE, 'info');
      else syncSheet(inputs);
      // Après les performances : un échec du journal ne bloque ni l'enregistrement ni le compte rendu.
      if (!(await syncJournal((j) => upsertLog(j, logFromWorkout(state, logId, report.durationMin))))) {
        toast.show(JOURNAL_NOT_SYNCED_MESSAGE, 'error');
      }
      void navigate('/report');
    } catch (e) {
      console.error('[workout] Enregistrement de la séance impossible :', e);
      // Rien n'est effacé : la séance reste en mémoire et en localStorage ; pas de compte rendu
      // d'une séance non enregistrée.
      saveLastReport(previousReport);
      toast.show(ERROR_MESSAGE, 'error');
      setFinishing(false);
    }
  };

  /**
   * Fin de séance enregistrée : met à jour le Google Sheet en arrière-plan, si une adresse est
   * enregistrée. Historique d'avant la séance + ses séries ; un échec ne bloque rien.
   */
  const syncSheet = (inputs: PerformanceInput[]): void => {
    const now = new Date().toISOString();
    const fresh = inputs.map((p, i): Performance => ({ ...p, id: `seance-${String(i)}`, createdAt: now }));
    sendToSavedSheet(() => sheetPayload(exercises, [...perfs, ...fresh]))?.then(
      () => {
        toast.show('Google Sheets mis à jour.', 'success');
      },
      (e: unknown) => {
        console.error('[workout] Envoi Google Sheets impossible :', e);
        toast.show(SHEETS_ERROR_MESSAGE, 'error');
      },
    );
  };

  return { finishing, finish };
}
