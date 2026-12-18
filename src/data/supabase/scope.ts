import type { Db, PgResult } from './client';

type Op = { m: string; args: unknown[] };

/** Verbe d'ouverture d'une requête : c'est lui qui reçoit le filtre ou la colonne `user_id`. */
const READS = new Set(['select', 'update', 'delete']);
const WRITES = new Set(['insert', 'upsert']);

/** Colonne `user_id` absente (base d'avant les comptes) : la requête est rejouée sans le filtre. */
const isMissingOwner = (r: PgResult): boolean =>
  !!r.error && ['42703', 'PGRST204'].includes(r.error.code ?? '') && r.error.message.toLowerCase().includes('user_id');

/**
 * Limite toutes les requêtes aux lignes d'un compte : `user_id = owner` sur chaque lecture,
 * mise à jour et suppression ; `user_id` posé sur chaque ligne insérée.
 *
 * Indispensable dès qu'un coach peut lire les lignes de ses athlètes (RLS `coach_read`) : sans ce
 * filtre, ses propres écrans mélangeraient ses données et les leurs. `owner()` renvoie `null` tant
 * qu'aucun compte n'est connu : les requêtes partent alors telles quelles (la RLS reste la barrière).
 *
 * `strict` (vue d'un athlète) : pas de repli sans filtre, jamais.
 */
export function scopeDb(db: Db, owner: () => string | null, opts: { strict?: boolean } = {}): Db {
  let ownerColumn = true;

  const build = (table: string, ops: Op[], id: string | null): PromiseLike<PgResult> => {
    let q: unknown = db.from(table);
    ops.forEach((op, i) => {
      let args = op.args;
      if (i === 0 && id !== null && WRITES.has(op.m)) {
        const rows = Array.isArray(args[0]) ? (args[0] as object[]) : [];
        args = [rows.map((r) => ({ ...r, user_id: id })), ...args.slice(1)];
      }
      q = (q as Record<string, (...a: unknown[]) => unknown>)[op.m]?.(...args);
      if (i === 0 && id !== null && READS.has(op.m)) {
        q = (q as Record<string, (...a: unknown[]) => unknown>).eq?.('user_id', id);
      }
    });
    return q as PromiseLike<PgResult>;
  };

  const exec = async (table: string, ops: Op[]): Promise<PgResult> => {
    const id = ownerColumn || opts.strict ? owner() : null;
    if (opts.strict && id === null) throw new Error('Athlète inconnu : lecture refusée.');
    const res = await build(table, ops, id);
    if (id !== null && !opts.strict && isMissingOwner(res)) {
      ownerColumn = false;
      return build(table, ops, null);
    }
    return res;
  };

  const chain = (table: string, ops: Op[]): unknown =>
    new Proxy({}, {
      get(_t, prop: string | symbol) {
        if (prop === 'then') {
          return (ok?: (v: PgResult) => unknown, ko?: (e: unknown) => unknown) => exec(table, ops).then(ok, ko);
        }
        if (typeof prop !== 'string') return undefined;
        return (...args: unknown[]) => chain(table, [...ops, { m: prop, args }]);
      },
    });

  return { from: (table) => chain(table, []) as ReturnType<Db['from']> };
}
