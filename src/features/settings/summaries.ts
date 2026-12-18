import type { DataBackend } from '@/data/ports';
import { useCoachLinks, useCoachRole, useCycleState, useOfflineQueueStatus } from '@/data/queries';
import { displayName } from '@/domain/coach';
import { currentBlock, defaultCycleState, lengthLabel } from '@/domain/cycles';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { plural } from '@/domain/text';
import { loadSheetsUrl } from '@/platform/googleSheets';
import type { ReminderPrefs } from '@/platform/notifications';
import { SCALE_OPTIONS, type DisplayPreferences } from './preferences';

/** Valeur affichée sous le titre d'une ligne ; \`tone\` la met en avant (actif, alerte, danger). */
export interface RowSummary {
  value?: string;
  tone?: 'warn' | 'on' | 'danger';
}

/** Résumés des lignes Entraînement : cycle réel d'aujourd'hui, durée et report ; rien tant que l'état n'est pas lu. */
export function useCycleSummary(): { cycle: RowSummary; duration: RowSummary } {
  const query = useCycleState();
  if (!query.isSuccess) return { cycle: {}, duration: {} };
  const today = todayIso();
  const block = currentBlock(query.data ?? defaultCycleState(today), today);
  return {
    cycle: { value: `Cycle ${block.current} · depuis le ${isoToShortFr(block.startedOn)}` },
    duration: { value: lengthLabel(block.lengthDays) + (block.extraDays > 0 ? ' · reporté' : '') },
  };
}

/** Résumé de la ligne Synchronisation, en alerte dès qu'une action est attendue. */
export function useSyncSummary(): RowSummary {
  const status = useOfflineQueueStatus();
  if (status.corrupt) return { value: 'File illisible', tone: 'warn' };
  if (status.blocked) return { value: 'Envoi bloqué', tone: 'warn' };
  if (status.pending > 0) return { value: `${plural(status.pending, 'lot')} en attente`, tone: 'warn' };
  return { value: 'Tout est envoyé' };
}

export const reminderSummary = (prefs: ReminderPrefs): RowSummary =>
  prefs.enabled ? { value: `Activés · ${prefs.time}`, tone: 'on' } : { value: 'Désactivés' };

/** Relu à chaque rendu : le panneau Google Sheets a pu enregistrer l'adresse. */
export const sheetsSummary = (): RowSummary =>
  loadSheetsUrl() !== '' ? { value: 'Relié · envoi en fin de séance', tone: 'on' } : { value: 'Non relié' };

export function displaySummary(prefs: DisplayPreferences): RowSummary {
  const scale = SCALE_OPTIONS.find((o) => o.value === prefs.fontScale)?.label ?? 'Normal';
  return { value: `Texte ${scale.toLowerCase()}${prefs.reduceMotion ? ' · animations réduites' : ''}` };
}

export const dataSummary = (kind: DataBackend['kind']): RowSummary => ({
  value: kind === 'mock' ? 'Démo, sur cet appareil · exporter' : 'Synchronisées · exporter',
});

/** Résumé de la ligne Coach : invitation reçue (en avant), coach actuel, ou rôle coach. */
export function useCoachSummary(): RowSummary {
  const links = useCoachLinks();
  const role = useCoachRole();
  if (!links.isSuccess) return {};
  const invites = links.data.asAthlete.filter((l) => l.status === 'pending').length;
  if (invites > 0) return { value: plural(invites, 'invitation reçue', 'invitations reçues'), tone: 'warn' };
  const coach = links.data.asAthlete.find((l) => l.status === 'active');
  if (coach) return { value: `Coaché par ${displayName(coach.coachName, coach.coachEmail)}`, tone: 'on' };
  if (role.data) return { value: 'Je suis coach', tone: 'on' };
  return { value: 'Aucun coach' };
}
