import type { Journal } from './journal';

/** Suivis facultatifs, choisis par l'athlète (Réglages, Suivis) et lus par son coach. */
export interface Tracking { sleep: boolean; nutrition: boolean }

/** Suivis en cours ; tant que rien n'a été choisi, tout est suivi (rien ne disparaît sans un choix). */
export const trackingOf = (journal: Journal | null | undefined): Tracking => journal?.tracking ?? { sleep: true, nutrition: true };

/** Active ou coupe un suivi ; les données déjà saisies sont gardées. */
export const setTracking = (j: Journal, patch: Partial<Tracking>): Journal => ({ ...j, tracking: { ...trackingOf(j), ...patch } });
