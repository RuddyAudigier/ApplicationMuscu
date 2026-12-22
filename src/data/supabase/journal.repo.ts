import type { Journal } from '../../domain/journal';
import type { JournalRepo } from '../ports';
import { parseJournal } from '../shared/journal';
import { type Db, fail, isSchemaGap, NO_ROWS, run } from './client';

/** Repli local tant que `scripts/sql/2026-11-25_journal.sql` n'est pas joué. */
export const STORAGE_KEY = 'mymuscle_journal_v1';

function readLocal(storage: Storage): Journal | null {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? parseJournal(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Table `journal`, une ligne par compte (clé `user_id`, RLS) ; absente → repli `localStorage` (un seul avertissement). */
export function createJournalRepo(db: Db, storage: Storage): JournalRepo {
  let warned = false;
  const warn = (): void => {
    if (warned) return;
    warned = true;
    console.warn('[data] Table journal absente (scripts/sql/2026-11-25_journal.sql non joué) : '
      + 'le journal est enregistré sur cet appareil uniquement.');
  };
  return {
    async get() {
      const ctx = 'Lecture du journal';
      const { data, error, status } = await run(
        db.from('journal').select('logs, block_notes, warmups').single(), ctx);
      if (error) {
        if (isSchemaGap(error)) warn();
        else if (error.code !== NO_ROWS) fail(error, ctx, status);
        return readLocal(storage);
      }
      const row = data as { logs: unknown; block_notes: unknown; warmups: unknown };
      const extra = (typeof row.warmups === 'object' && row.warmups !== null ? row.warmups : {}) as Partial<
        Record<'setups' | 'coachNotes' | 'sleep' | 'naps' | 'supersets' | 'tracking', unknown>
      >;
      return parseJournal({
        logs: row.logs, blockNotes: row.block_notes, warmups: row.warmups,
        setups: extra.setups, coachNotes: extra.coachNotes, sleep: extra.sleep, naps: extra.naps,
        supersets: extra.supersets, tracking: extra.tracking,
      });
    },

    async save(j) {
      const ctx = 'Sauvegarde du journal';
      const { error, status } = await run(db.from('journal').upsert([{
        logs: j.logs,
        block_notes: j.blockNotes,
        // Réglages, remarques du coach par variante, nuits, siestes, supersets et suivis choisis rangés dans la colonne JSON
        // `warmups` : aucune migration SQL.
        warmups: {
          ...j.warmups, setups: j.setups, coachNotes: j.coachNotes, sleep: j.sleep, naps: j.naps, supersets: j.supersets,
          tracking: j.tracking,
        },
        updated_at: new Date().toISOString(),
      }], { onConflict: 'user_id' }), ctx);
      if (!error) return;
      if (!isSchemaGap(error)) fail(error, ctx, status);
      warn();
      storage.setItem(STORAGE_KEY, JSON.stringify(j));
    },
  };
}
