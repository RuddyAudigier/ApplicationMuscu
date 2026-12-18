import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useBackend, useCycleState, useOfflineQueueStatus } from '@/data/queries';
import { currentBlock, defaultCycleState, lengthLabel } from '@/domain/cycles';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { plural } from '@/domain/text';
import { loadSheetsUrl } from '@/platform/googleSheets';
import { loadReminderPrefs, remindersAvailable, saveReminderPrefs, type ReminderPrefs } from '@/platform/notifications';
import { PageHeader, Sheet, useToast } from '@/ui';
import { AccountCard } from './AccountCard';
import { CyclePanel } from './panels/CyclePanel';
import { DataPanel } from './panels/DataPanel';
import { DeletePanel } from './panels/DeletePanel';
import { DisplayPanel, SCALE_OPTIONS } from './panels/DisplayPanel';
import { DurationPanel } from './panels/DurationPanel';
import { ImportPanel, SheetsPanel } from './panels/RecordsPanels';
import { ReminderPanel } from './panels/ReminderPanel';
import { SyncPanel } from './panels/SyncPanel';
import { applyPreferences, loadPreferences, savePreferences, type DisplayPreferences } from './preferences';
import { SettingsGroup, SettingsRow } from './SettingsRow';
import styles from './SettingsScreen.module.css';

/** Réglages ouverts dans un panneau ; `duration` peut être demandé par Programme (state de navigation). */
type PanelId = 'cycle' | 'duration' | 'reminders' | 'sheets' | 'import' | 'sync' | 'display' | 'data' | 'delete';

const PANEL_TITLES: Record<Exclude<PanelId, 'sheets' | 'import'>, string> = {
  cycle: 'Cycle en cours',
  duration: 'Durée et report',
  reminders: 'Rappels',
  sync: 'Synchronisation',
  display: 'Affichage',
  data: 'Données',
  delete: 'Supprimer mon compte',
};

function isPanel(value: unknown): value is PanelId {
  return typeof value === 'string' && (value in PANEL_TITLES || value === 'sheets' || value === 'import');
}

/** Résumés des lignes Entraînement : cycle réel d'aujourd'hui, durée et report ; rien tant que l'état n'est pas lu. */
function useCycleSummary(): { cycle?: string; duration?: string } {
  const query = useCycleState();
  if (!query.isSuccess) return {};
  const today = todayIso();
  const block = currentBlock(query.data ?? defaultCycleState(today), today);
  return {
    cycle: `Cycle ${block.current} · depuis le ${isoToShortFr(block.startedOn)}`,
    duration: lengthLabel(block.lengthDays) + (block.extraDays > 0 ? ' · reporté' : ''),
  };
}

/** Résumé de la ligne Synchronisation, en alerte dès qu'une action est attendue. */
function useSyncSummary(): { value: string; warn: boolean } {
  const status = useOfflineQueueStatus();
  if (status.corrupt) return { value: 'File illisible', warn: true };
  if (status.blocked) return { value: 'Envoi bloqué', warn: true };
  if (status.pending > 0) return { value: `${plural(status.pending, 'lot')} en attente`, warn: true };
  return { value: 'Tout est envoyé', warn: false };
}

/**
 * Réglages : compte en tête, puis les réglages faits une fois ou rarement, groupés en lignes
 * (valeur actuelle visible) qui ouvrent chacune leur panneau.
 */
export function SettingsScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { kind } = useBackend();
  const requested: unknown = (location.state as { panel?: unknown } | null)?.panel;
  const [panel, setPanel] = useState<PanelId | null>(isPanel(requested) ? requested : null);
  const [display, setDisplay] = useState<DisplayPreferences>(() => loadPreferences());
  const [reminders, setReminders] = useState<ReminderPrefs>(() => loadReminderPrefs());
  // Relu à chaque fermeture de panneau : le panneau Google Sheets a pu enregistrer l'adresse.
  const [sheetsLinked, setSheetsLinked] = useState(() => loadSheetsUrl() !== '');
  const cycle = useCycleSummary();
  const sync = useSyncSummary();

  /* Ouvert directement (lien, rechargement) : pas d’historique interne, retour à l’accueil. */
  const goBack = () => {
    if (location.key === 'default') void navigate('/');
    else void navigate(-1);
  };
  const close = () => {
    setPanel(null);
    setSheetsLinked(loadSheetsUrl() !== '');
  };

  const updateDisplay = (next: DisplayPreferences) => {
    setDisplay(next);
    applyPreferences(next);
    if (!savePreferences(next)) toast.show('Réglage appliqué, mais il n’a pas pu être mémorisé sur cet appareil.', 'error');
  };
  const updateReminders = (next: ReminderPrefs) => {
    setReminders(next);
    saveReminderPrefs(next);
  };

  const scale = SCALE_OPTIONS.find((o) => o.value === display.fontScale)?.label ?? 'Normal';
  const panels: Record<keyof typeof PANEL_TITLES, ReactNode> = {
    cycle: <CyclePanel />,
    duration: <DurationPanel />,
    reminders: <ReminderPanel prefs={reminders} onChange={updateReminders} />,
    sync: <SyncPanel />,
    display: <DisplayPanel prefs={display} onChange={updateDisplay} />,
    data: <DataPanel />,
    delete: <DeletePanel />,
  };
  const generic = panel !== null && panel !== 'sheets' && panel !== 'import' ? panel : null;

  return (
    <div className={styles.screen}>
      <PageHeader title="Réglages" onBack={goBack} />
      <AccountCard />

      <SettingsGroup title="Entraînement">
        <SettingsRow icon="calendar" title="Cycle en cours" value={cycle.cycle} onClick={() => { setPanel('cycle'); }} />
        <SettingsRow icon="repeat" title="Durée et report" value={cycle.duration} onClick={() => { setPanel('duration'); }} />
        {remindersAvailable() && (
          <SettingsRow
            icon="bell"
            title="Rappels"
            value={reminders.enabled ? `Activés · ${reminders.time}` : 'Désactivés'}
            tone={reminders.enabled ? 'on' : undefined}
            onClick={() => { setPanel('reminders'); }}
          />
        )}
      </SettingsGroup>

      <SettingsGroup title="Records">
        <SettingsRow
          icon="table"
          title="Google Sheets"
          value={sheetsLinked ? 'Relié · envoi en fin de séance' : 'Non relié'}
          tone={sheetsLinked ? 'on' : undefined}
          onClick={() => { setPanel('sheets'); }}
        />
        <SettingsRow icon="upload" title="Importer un fichier" value="Excel ou CSV" onClick={() => { setPanel('import'); }} />
      </SettingsGroup>

      <SettingsGroup title="Cet appareil">
        <SettingsRow
          icon="sync"
          title="Synchronisation"
          value={sync.value}
          tone={sync.warn ? 'warn' : undefined}
          onClick={() => { setPanel('sync'); }}
        />
        <SettingsRow
          icon="text"
          title="Affichage"
          value={`Texte ${scale.toLowerCase()}${display.reduceMotion ? ' · animations réduites' : ''}`}
          onClick={() => { setPanel('display'); }}
        />
      </SettingsGroup>

      <SettingsGroup title="Aide et données">
        <SettingsRow icon="book" title="Guide de l’application" value="Méthode, séances, records" onClick={() => { void navigate('/docs'); }} />
        <SettingsRow icon="lock" title="Confidentialité" value="Ce que l’app garde, tes droits" onClick={() => { void navigate('/confidentialite'); }} />
        <SettingsRow
          icon="database"
          title="Données"
          value={kind === 'mock' ? 'Démo, sur cet appareil · exporter' : 'Synchronisées · exporter'}
          onClick={() => { setPanel('data'); }}
        />
        <SettingsRow icon="trash" title="Supprimer mon compte" value="Définitif, efface toutes tes données" tone="danger" onClick={() => { setPanel('delete'); }} />
      </SettingsGroup>

      <footer className={styles.about}>
        <p className={styles.aboutName}>MyMuscle</p>
        <p className={styles.text}>
          Méthode fontesque : deux cycles A/B alternés par blocs de quelques semaines, une tentative de PR choisie avant
          chaque série, et des séries modulables selon la forme du jour.
        </p>
      </footer>

      <Sheet open={generic !== null} onClose={close} title={generic ? PANEL_TITLES[generic] : ''}>
        {generic && panels[generic]}
      </Sheet>
      <SheetsPanel open={panel === 'sheets'} onClose={close} />
      <ImportPanel open={panel === 'import'} onClose={close} />
    </div>
  );
}
