import type { ReactNode } from 'react';
import type { DataBackend } from '@/data/ports';
import { CsvImportPanel, SheetsLinkPanel } from '@/features/records';
import { remindersAvailable, type ReminderPrefs } from '@/platform/notifications';
import type { IconName } from '@/ui';
import { CoachPanel } from './panels/CoachPanel';
import { CyclePanel } from './panels/CyclePanel';
import { DataPanel } from './panels/DataPanel';
import { DeletePanel } from './panels/DeletePanel';
import { DisplayPanel } from './panels/DisplayPanel';
import { DurationPanel } from './panels/DurationPanel';
import { ReminderPanel } from './panels/ReminderPanel';
import { SyncPanel } from './panels/SyncPanel';
import type { DisplayPreferences } from './preferences';
import { dataSummary, displaySummary, reminderSummary, sheetsSummary, type RowSummary } from './summaries';

/** Ce que l'écran fournit aux lignes (résumés) et aux panneaux (état, fermeture). */
export interface SettingsContext {
  kind: DataBackend['kind'];
  cycle: { cycle: RowSummary; duration: RowSummary };
  sync: RowSummary;
  coach: RowSummary;
  display: DisplayPreferences;
  setDisplay: (next: DisplayPreferences) => void;
  reminders: ReminderPrefs;
  setReminders: (next: ReminderPrefs) => void;
  close: () => void;
}

export const SETTINGS_GROUPS = ['Entraînement', 'Coach', 'Records', 'Cet appareil', 'Aide et données'] as const;

interface BaseItem {
  id: string;
  group: (typeof SETTINGS_GROUPS)[number];
  icon: IconName;
  title: string;
  summary: (ctx: SettingsContext) => RowSummary;
  /** Ligne masquée si faux (ex. rappels hors Android). */
  available?: () => boolean;
}
/** Ligne qui ouvre un panneau ; son contenu n'est monté qu'à l'ouverture. */
interface PanelItem extends BaseItem {
  render: (ctx: SettingsContext) => ReactNode;
}
/** Ligne qui ouvre une page. */
interface LinkItem extends BaseItem {
  to: string;
}
type SettingsItem = PanelItem | LinkItem;

/**
 * Tous les réglages, dans l'ordre d'affichage : ajouter un réglage = ajouter une entrée ici.
 * L'identifiant d'un panneau est aussi celui accepté depuis la navigation (\`state.panel\`).
 */
export const SETTINGS_ITEMS = [
  { id: 'cycle', group: 'Entraînement', icon: 'calendar', title: 'Cycle en cours', summary: (c) => c.cycle.cycle, render: () => <CyclePanel /> },
  { id: 'duration', group: 'Entraînement', icon: 'repeat', title: 'Durée et report', summary: (c) => c.cycle.duration, render: () => <DurationPanel /> },
  {
    id: 'reminders',
    group: 'Entraînement',
    icon: 'bell',
    title: 'Rappels',
    available: remindersAvailable,
    summary: (c) => reminderSummary(c.reminders),
    render: (c) => <ReminderPanel prefs={c.reminders} onChange={c.setReminders} />,
  },
  { id: 'coach', group: 'Coach', icon: 'user', title: 'Coach', summary: (c) => c.coach, render: (c) => <CoachPanel onDone={c.close} /> },
  { id: 'sheets', group: 'Records', icon: 'table', title: 'Google Sheets', summary: sheetsSummary, render: (c) => <SheetsLinkPanel onDone={c.close} /> },
  { id: 'import', group: 'Records', icon: 'upload', title: 'Importer un fichier', summary: () => ({ value: 'Excel ou CSV' }), render: () => <CsvImportPanel /> },
  { id: 'sync', group: 'Cet appareil', icon: 'sync', title: 'Synchronisation', summary: (c) => c.sync, render: () => <SyncPanel /> },
  {
    id: 'display',
    group: 'Cet appareil',
    icon: 'text',
    title: 'Affichage',
    summary: (c) => displaySummary(c.display),
    render: (c) => <DisplayPanel prefs={c.display} onChange={c.setDisplay} />,
  },
  { id: 'docs', group: 'Aide et données', icon: 'book', title: 'Guide de l’application', summary: () => ({ value: 'Méthode, séances, records' }), to: '/docs' },
  { id: 'privacy', group: 'Aide et données', icon: 'lock', title: 'Confidentialité', summary: () => ({ value: 'Ce que l’app garde, tes droits' }), to: '/confidentialite' },
  { id: 'data', group: 'Aide et données', icon: 'database', title: 'Données', summary: (c) => dataSummary(c.kind), render: () => <DataPanel /> },
  {
    id: 'delete',
    group: 'Aide et données',
    icon: 'trash',
    title: 'Supprimer mon compte',
    summary: () => ({ value: 'Définitif, efface toutes tes données', tone: 'danger' }),
    render: () => <DeletePanel />,
  },
] as const satisfies readonly SettingsItem[];

/** Réglage ouvert dans un panneau. */
export type PanelId = Extract<(typeof SETTINGS_ITEMS)[number], { render: unknown }>['id'];

/** Panneaux par identifiant. */
const PANELS = new Map<string, PanelItem>(
  SETTINGS_ITEMS.flatMap((item): [string, PanelItem][] => ('render' in item ? [[item.id, item]] : [])),
);

export function isPanel(value: unknown): value is PanelId {
  return typeof value === 'string' && PANELS.has(value);
}

/** Entrée d'un panneau, pour son titre et son contenu. */
export function panelItem(id: PanelId): PanelItem {
  const item = PANELS.get(id);
  if (!item) throw new Error(`Panneau de réglage inconnu : ${id}`);
  return item;
}
