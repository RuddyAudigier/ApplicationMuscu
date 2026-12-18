import { useState } from 'react';
import type { Exercise, Performance } from '@/domain/model';
import { sheetPayload } from '@/domain/sheetExport';
import { isSheetsUrl, loadSheetsUrl, saveSheetsUrl, sendToSheet, type SheetResult } from '@/platform/googleSheets';
import { Button, Field, Sheet, useToast } from '@/ui';
import styles from './Records.module.css';

/** Résumé de l'envoi, avec ce qui a dû être créé faute de nom correspondant dans le Sheet. */
function resultMessage({ written, createdTabs, createdBlocks }: SheetResult): string {
  const parts = [written === 0 ? 'Google Sheets déjà à jour.' : `${String(written)} records mis à jour dans Google Sheets.`];
  if (createdTabs.length > 0) parts.push(`Onglets créés : ${createdTabs.join(', ')}.`);
  if (createdBlocks.length > 0) parts.push(`Variantes ajoutées : ${createdBlocks.join(', ')}.`);
  return parts.join(' ');
}

export interface SheetsExportSheetProps {
  open: boolean;
  onClose: () => void;
  exercises: Exercise[];
  perfs: Performance[];
  /** Faux tant que les records ne sont pas chargés : l'envoi manuel attend. */
  ready?: boolean;
}

/** Liaison au Google Sheet : adresse du script, puis envoi de tous les records (manuel ou en fin de séance). */
export function SheetsExportSheet({ open, onClose, exercises, perfs, ready = true }: SheetsExportSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Google Sheets">
      {open && <ExportForm exercises={exercises} perfs={perfs} ready={ready} onClose={onClose} />}
    </Sheet>
  );
}

/** Adresse du script (mémorisée sur l'appareil) et bouton d'envoi. */
function ExportForm({ exercises, perfs, ready, onClose }: Omit<SheetsExportSheetProps, 'open'>) {
  const toast = useToast();
  const [url, setUrl] = useState(loadSheetsUrl);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const urlError = isSheetsUrl(url) ? undefined : 'Colle l’URL « Application Web » du script (https://script.google.com/…)';

  const send = async (): Promise<void> => {
    setTried(true);
    if (urlError) return;
    saveSheetsUrl(url);
    if (!ready) return;
    setSending(true);
    try {
      const result = await sendToSheet(url, sheetPayload(exercises, perfs));
      toast.show(resultMessage(result), 'success');
      onClose();
    } catch {
      toast.show('Envoi impossible. Vérifie l’adresse du script et ta connexion.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={styles.editForm}>
      <p className={styles.sheetsIntro}>
        Chaque exercice remplit l’onglet du même nom, chaque variante le bloc du même nom. Une case n’est remplie que si elle est vide ou si l’appli a un poids plus lourd : rien n’est effacé. Un onglet ou un bloc manquant est créé.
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
