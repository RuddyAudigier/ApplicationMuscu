import type { Id } from './model';

/** Superset : deux exercices consécutifs de la séance, faits en alternant une série de chaque. */
export type SupersetPair = [Id, Id];

/** Paires encore valables pour cet ordre d'exercices : consécutives, un exercice dans une seule paire. */
export function validPairs(order: Id[], pairs: SupersetPair[]): SupersetPair[] {
  const used = new Set<Id>();
  const out: SupersetPair[] = [];
  for (const [a, b] of pairs) {
    const i = order.indexOf(a);
    if (i < 0 || order[i + 1] !== b || used.has(a) || used.has(b)) continue;
    used.add(a);
    used.add(b);
    out.push([a, b]);
  }
  return out;
}

/** Lie (ou délie) l'exercice `index` et le suivant ; un lien existant sur l'un des deux est remplacé. */
export function togglePair(order: Id[], pairs: SupersetPair[], index: number): SupersetPair[] {
  const a = order[index];
  const b = order[index + 1];
  if (a === undefined || b === undefined) return validPairs(order, pairs);
  const current = validPairs(order, pairs);
  if (current.some(([x, y]) => x === a && y === b)) return current.filter(([x]) => x !== a);
  return [...current.filter(([x, y]) => x !== a && y !== a && x !== b && y !== b), [a, b]];
}

/** Partenaire de superset d'un exercice, `null` sinon. */
export function partnerOf(pairs: SupersetPair[], id: Id): Id | null {
  for (const [a, b] of pairs) {
    if (a === id) return b;
    if (b === id) return a;
  }
  return null;
}
