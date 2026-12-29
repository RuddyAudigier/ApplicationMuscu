import { useState } from 'react';
import { useExercises, usePerformances } from '@/data/queries';
import { sheetPayload } from '@/domain/sheetExport';
import { isSheetsUrl, loadSheetsUrl, saveSheetsUrl, sendToSheet, type SheetResult } from '@/platform/googleSheets';
import { Button, Field, useToast } from '@/ui';
import styles from './Records.module.css';

/** Résumé de l'envoi, avec ce qui a dû être créé faute de nom correspondant dans le Sheet. */
function resultMessage({ written, cleared, createdTabs, createdBlocks }: SheetResult): string {
  const parts = [
    written === 0 && cleared === 0 ? 'Google Sheets déjà à jour.' : `${String(written)} records mis à jour dans Google Sheets.`,
  ];
  if (cleared > 0) parts.push(`${String(cleared)} record${cleared > 1 ? 's' : ''} battu${cleared > 1 ? 's' : ''} retiré${cleared > 1 ? 's' : ''}.`);
  if (createdTabs.length > 0) parts.push(`Onglets créés : ${createdTabs.join(', ')}.`);
  if (createdBlocks.length > 0) parts.push(`Variantes ajoutées : ${createdBlocks.join(', ')}.`);
  return parts.join(' ');
}

/**
 * Liaison au Google Sheet (contenu d'un panneau) : adresse du script, mémorisée sur l'appareil,
 * puis envoi de tous les records. L'envoi suit aussi chaque fin de séance. `onDone` après un envoi réussi.
 */
export function SheetsLinkPanel({ onDone }: { onDone: () => void }) {
  const exercisesQuery = useExercises();
  const perfsQuery = usePerformances();
  // L'envoi manuel attend les records chargés.
  const ready = exercisesQuery.isSuccess && perfsQuery.isSuccess;
  const toast = useToast();
  const [url, setUrl] = useState(loadSheetsUrl);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const urlError = isSheetsUrl(url) ? undefined : 'Colle l’URL « Application Web » du script (https://script.google.com/…)';

  const send = async (): Promise<void> => {
    setTried(true);
    if (urlError) return;
    saveSheetsUrl(url);
    setSending(true);
    try {
      const result = await sendToSheet(url, sheetPayload(exercisesQuery.data ?? [], perfsQuery.data ?? []));
      toast.show(resultMessage(result), 'success');
      onDone();
    } catch {
      toast.show('Envoi impossible. Vérifie l’adresse du script et ta connexion.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={styles.editForm}>
      <p className={styles.sheetsIntro}>
        Chaque exercice remplit l’onglet du même nom, chaque variante le bloc du même nom. Une case n’est remplie que si elle est vide ou si l’appli a un poids plus lourd. Comme dans « Mes records », une case battue (autant de poids ou plus, à plus de reps) est vidée. Un onglet ou un bloc manquant est créé.
      </p>
      <Field
        label="Adresse du script"
        inputMode="url"
        autoComplete="off"
        placeholder="https://script.google.com/macros/s/…/exec"
        value={url}
        hint="À coller une seule fois : elle reste enregistrée sur ce téléphone, et l’envoi se fait ensuite tout seul à chaque fin de séance."
        error={tried ? urlError : undefined}
        onChange={(e) => {
          setUrl(e.target.value);
        }}
      />
      <Button variant="accent" size="lg" fullWidth icon="table" loading={sending} disabled={!ready} onClick={() => void send()}>
        Envoyer mes records
      </Button>
      {!ready && <p className={styles.sheetsIntro}>Chargement des records…</p>}
    </div>
  );
}
