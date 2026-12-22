import type { SupabaseClient, User } from '@supabase/supabase-js';
import { z } from 'zod';

const stored = z.object({ user: z.object({ id: z.string(), email: z.string().optional(), user_metadata: z.record(z.string(), z.unknown()) }) });

export type StoredUser = Pick<User, 'id' | 'email' | 'user_metadata'>;

/**
 * Compte de la session gardée par supabase-js sur l'appareil. Elle n'est effacée qu'à la déconnexion
 * ou si le serveur la refuse : tant qu'elle est là, un jeton expiré sans réseau n'est pas une déconnexion.
 */
export function storedUser(client: SupabaseClient): StoredUser | null {
  const key = (client.auth as unknown as { storageKey?: string } | undefined)?.storageKey;
  if (!key) return null;
  try {
    return stored.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null')).data?.user ?? null;
  } catch {
    return null;
  }
}
