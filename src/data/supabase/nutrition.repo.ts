import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Id } from '../../domain/model';
import { isNetworkMessage } from '../authErrors';
import { BackendError, NetworkError, type NutritionRepo } from '../ports';
import { type Db, fail, isSchemaGap, must, run } from './client';

/** Espace de fichiers privé des captures ; chemin : `<compte>/<fichier>.jpg`. */
const BUCKET = 'nutrition';
const TABLE = 'nutrition_captures';
const LINK_SECONDS = 30 * 60;
const PAGE = 1000;
const NOT_INSTALLED = 'Espace nutrition pas encore installé sur le serveur (script SQL 2026-12-22_nutrition.sql).';

/** Images des captures : la base ne garde que le chemin. */
export interface NutritionFiles {
  upload(path: string, image: Blob): Promise<void>;
  /** Liens temporaires par chemin ; un chemin sans fichier est absent du résultat. */
  links(paths: string[], seconds: number): Promise<Map<string, string>>;
  remove(paths: string[]): Promise<void>;
}

interface StorageFailure { message: string }

function storageError(error: StorageFailure, context: string): Error {
  if (/bucket not found/i.test(error.message)) return new BackendError(NOT_INSTALLED);
  if (isNetworkMessage(error.message)) {
    return new NetworkError(`${context} : réseau indisponible (${error.message}).`);
  }
  return new BackendError(`${context} : ${error.message}`);
}

export function createNutritionFiles(client: SupabaseClient): NutritionFiles {
  return {
    async upload(path, image) {
      const { error } = await client.storage.from(BUCKET).upload(path, image, { contentType: 'image/jpeg', upsert: false });
      if (error) throw storageError(error, 'Envoi de la capture');
    },
    async links(paths, seconds) {
      const { data, error } = await client.storage.from(BUCKET).createSignedUrls(paths, seconds);
      if (error) throw storageError(error, 'Lecture des captures');
      return new Map(data.flatMap((d): [string, string][] => (d.path && !d.error && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
    },
    async remove(paths) {
      const { error } = await client.storage.from(BUCKET).remove(paths);
      if (error) throw storageError(error, 'Suppression de la capture');
    },
  };
}

/** Efface toutes les images d'un compte (suppression du compte) ; rien à faire si l'espace n'existe pas. */
export async function deleteNutritionFiles(client: SupabaseClient, userId: Id): Promise<void> {
  const bucket = client.storage.from(BUCKET);
  for (;;) {
    const { data, error } = await bucket.list(userId, { limit: 100 });
    if (error) {
      if (/bucket not found/i.test(error.message)) return;
      throw storageError(error, 'Suppression des captures');
    }
    if (data.length === 0) return;
    const removed = await bucket.remove(data.map((f) => `${userId}/${f.name}`));
    if (removed.error) throw storageError(removed.error, 'Suppression des captures');
    // Suppression refusée en silence : ne pas boucler sans fin.
    if (removed.data.length === 0) throw new BackendError('Suppression des captures refusée par le serveur.');
  }
}

/** L'écriture a pu aboutir malgré l'erreur (réseau coupé, passerelle 502/504). */
const isUncertain = (e: unknown): boolean =>
  e instanceof NetworkError || (e instanceof BackendError && (e.status === 502 || e.status === 504));

const rowSchema = z.object({ id: z.string(), day: z.string(), path: z.string(), created_at: z.string() });

/** Captures nutrition : une ligne par image (`nutrition_captures`), le fichier dans l'espace privé. */
export function createNutritionRepo(db: Db, files: NutritionFiles, owner: () => Id | null): NutritionRepo {
  return {
    async list(from, to, linkSeconds = LINK_SECONDS) {
      const ctx = 'Lecture des captures nutrition';
      const rows: z.infer<typeof rowSchema>[] = [];
      for (let page = 0; ; page += 1) {
        const { data, error, status } = await run(
          db.from(TABLE).select('id, day, path, created_at').gte('day', from).lte('day', to)
            .order('created_at', { ascending: true }).order('id', { ascending: true })
            .range(page * PAGE, (page + 1) * PAGE - 1), ctx);
        if (error) {
          if (isSchemaGap(error)) return [];
          fail(error, ctx, status);
        }
        const batch = z.array(rowSchema).parse(data ?? []);
        rows.push(...batch);
        if (batch.length < PAGE) break;
      }
      if (rows.length === 0) return [];
      const links = await files.links(rows.map((r) => r.path), linkSeconds);
      return rows.map((r) => ({ id: r.id, day: r.day, createdAt: r.created_at, url: links.get(r.path) ?? null }));
    },

    async add(day, image) {
      const id = owner();
      if (id === null) throw new NetworkError('Session expirée : reconnecte-toi.');
      const path = `${id}/${crypto.randomUUID()}.jpg`;
      await files.upload(path, image);
      const ctx = 'Enregistrement de la capture';
      try {
        const { error, status } = await run(db.from(TABLE).insert([{ day, path }]), ctx, { idempotent: false });
        if (error) {
          if (isSchemaGap(error)) throw new BackendError(NOT_INSTALLED);
          fail(error, ctx, status);
        }
      } catch (e) {
        // Ligne refusée : l'image ne doit pas rester orpheline (l'erreur d'origine prime). Réponse perdue :
        // la ligne existe peut-être, l'image est gardée pour ne pas laisser une capture sans fichier.
        if (!isUncertain(e)) await files.remove([path]).catch(() => undefined);
        throw e;
      }
    },

    async remove(id) {
      const ctx = 'Suppression de la capture';
      const found = z.array(z.object({ path: z.string() })).parse(await must(db.from(TABLE).select('path').eq('id', id), ctx));
      // Image d'abord : si la ligne ne part pas ensuite, la suppression peut être rejouée.
      if (found.length > 0) await files.remove(found.map((f) => f.path));
      await must(db.from(TABLE).delete().eq('id', id), ctx);
    },
  };
}
