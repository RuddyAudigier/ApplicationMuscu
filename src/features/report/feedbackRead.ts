import type { SessionFeedback } from '@/domain/coach';

/** Retours du coach déjà lus par l'athlète (sur cet appareil) : `séance|date de mise à jour`. */
export const FEEDBACK_READ_KEY = 'coach_feedback_read_v1';

const stamp = (f: SessionFeedback): string => `${f.sessionKey}|${f.updatedAt}`;

function readAll(): Set<string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(FEEDBACK_READ_KEY) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Retour pas encore ouvert (nouveau, ou corrigé depuis la dernière lecture). */
export const isFeedbackUnread = (f: SessionFeedback): boolean => f.text.trim() !== '' && !readAll().has(stamp(f));

export function markFeedbackRead(f: SessionFeedback): void {
  const all = readAll();
  if (all.has(stamp(f))) return;
  all.add(stamp(f));
  localStorage.setItem(FEEDBACK_READ_KEY, JSON.stringify([...all].slice(-300)));
}
