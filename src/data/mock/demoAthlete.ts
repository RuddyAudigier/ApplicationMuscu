/** Coach fictif qui invite le compte démo (côté athlète de la démo). */
export const DEMO_COACH = { id: 'demo-coach', email: 'coach@mymuscle.app', name: 'Coach démo' };

/** Stockage préfixé : la base d'un athlète démo vit à côté de celle du compte démo, sans la toucher. */
export function prefixedStorage(storage: Storage, prefix: string): Storage {
  return {
    get length() { return storage.length; },
    clear: () => {
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k?.startsWith(prefix)) keys.push(k);
      }
      keys.forEach((k) => { storage.removeItem(k); });
    },
    getItem: (k) => storage.getItem(prefix + k),
    key: (i) => storage.key(i),
    removeItem: (k) => { storage.removeItem(prefix + k); },
    setItem: (k, v) => { storage.setItem(prefix + k, v); },
  };
}
