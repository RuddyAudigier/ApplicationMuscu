import type { SheetPayload } from '@/domain/sheetExport';

/** Adresse du script Apps Script, propre au compte (effacée quand le compte change). */
export const SHEETS_URL_KEY = 'google_sheets_url_v1';
const SCRIPT_URL = /^https:\/\/script\.google(usercontent)?\.com\/.+/;

/** Adresse du script enregistrée sur l'appareil ; chaîne vide si aucune. */
export function loadSheetsUrl(): string {
  try {
    return localStorage.getItem(SHEETS_URL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveSheetsUrl(url: string): void {
  try {
    localStorage.setItem(SHEETS_URL_KEY, url.trim());
  } catch {
    // Stockage bloqué : l'adresse reste valable pour cet envoi.
  }
}

/** `true` si l'adresse ressemble à un déploiement Apps Script (`https://script.google.com/...`). */
export const isSheetsUrl = (url: string): boolean => SCRIPT_URL.test(url.trim());

/**
 * Réponse du script : records écrits, records battus vidés (0 avec un script d'avant cette règle),
 * onglets et blocs de variante créés faute de correspondance.
 */
export interface SheetResult {
  written: number;
  cleared: number;
  createdTabs: string[];
  createdBlocks: string[];
}

/**
 * Envoie les records au script Apps Script du Sheet, qui remplit les onglets d'exercice.
 * Corps en `text/plain` : requête simple, sans pré-vol CORS (refusé par Apps Script).
 * Lève une erreur si le script ne confirme pas.
 */
export async function sendToSheet(url: string, payload: SheetPayload): Promise<SheetResult> {
  const res = await fetch(url.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${String(res.status)}`);
  const body = (await res.json()) as Partial<SheetResult> & { ok?: boolean; error?: string };
  if (body.ok !== true) throw new Error(body.error ?? 'Réponse inattendue du script');
  return {
    written: body.written ?? 0,
    cleared: body.cleared ?? 0,
    createdTabs: body.createdTabs ?? [],
    createdBlocks: body.createdBlocks ?? [],
  };
}

/**
 * Envoi automatique de fin de séance vers l'adresse enregistrée.
 * `null` sans adresse valide : rien n'est calculé ni envoyé.
 */
export function sendToSavedSheet(payload: () => SheetPayload): Promise<SheetResult> | null {
  const url = loadSheetsUrl();
  return isSheetsUrl(url) ? sendToSheet(url, payload()) : null;
}
