import { isAuthSessionMissingError, type SupabaseClient, type User } from '@supabase/supabase-js';
import { z } from 'zod';
import type { CoachLink, CoachLinks, SessionFeedback } from '../../domain/coach';
import type { Id } from '../../domain/model';
import { isNetworkMessage } from '../authErrors';
import { CoachFailure, NetworkError, type CoachErrorCode, type CoachRepo, type TrainingData } from '../ports';
import { coachView } from '../shared/coachView';
import { type Db, isSchemaGap, must, run } from './client';

const linkRow = z.object({
  id: z.string(),
  status: z.enum(['pending', 'active', 'refused', 'cancelled', 'ended', 'expired']),
  coach_id: z.string(),
  coach_name: z.string().nullish(),
  coach_email: z.string().nullish(),
  athlete_id: z.string().nullish(),
  athlete_name: z.string().nullish(),
  invited_email: z.string(),
  created_at: z.string(),
  consent_at: z.string().nullish(),
});

const toLink = (r: z.infer<typeof linkRow>): CoachLink => ({
  id: r.id,
  status: r.status,
  coachId: r.coach_id,
  coachName: r.coach_name ?? '',
  coachEmail: r.coach_email ?? '',
  athleteId: r.athlete_id ?? null,
  athleteName: r.athlete_name ?? '',
  invitedEmail: r.invited_email,
  createdAt: r.created_at,
  consentAt: r.consent_at ?? null,
});

const linksPayload = z.object({ as_coach: z.array(z.unknown()).nullish(), as_athlete: z.array(z.unknown()).nullish() });

const toLinks = (rows: unknown[] | null | undefined): CoachLink[] => (rows ?? []).flatMap((r) => {
  const row = linkRow.safeParse(r);
  if (!row.success) console.warn('[coach] Lien illisible ignoré.');
  return row.success ? [toLink(row.data)] : [];
});

/** Lit la réponse de `coach_links_mine` ; une ligne illisible est ignorée (avertie), jamais bloquante. */
export function parseLinks(data: unknown): CoachLinks {
  const parsed = linksPayload.safeParse(data);
  if (!parsed.success) {
    console.warn('[coach] Réponse coach_links_mine illisible.');
    return { asCoach: [], asAthlete: [] };
  }
  return {
    asCoach: toLinks(parsed.data.as_coach),
    asAthlete: toLinks(parsed.data.as_athlete),
  };
}

const feedbackRow = z.object({
  session_key: z.string(), text: z.string(), coach_name: z.string().nullish(), updated_at: z.string(),
});

/** Retours lus depuis `coach_feedback` ; une ligne illisible est ignorée. */
function parseFeedback(data: unknown): SessionFeedback[] {
  return (Array.isArray(data) ? data : []).flatMap((r) => {
    const row = feedbackRow.safeParse(r);
    return row.success
      ? [{ sessionKey: row.data.session_key, text: row.data.text, coachName: row.data.coach_name ?? '', updatedAt: row.data.updated_at }]
      : [];
  });
}

const CODES: CoachErrorCode[] = ['self', 'too_many', 'already_linked', 'already_coached', 'consent', 'not_found'];

/** Erreur d'une fonction SQL → `CoachFailure` (exception « coach:<code> »). */
function coachFailure(error: { code?: string; message: string }): CoachFailure {
  const m = /coach:([a-z_]+)/.exec(error.message);
  const code = CODES.find((c) => c === m?.[1]);
  if (code) return new CoachFailure(code);
  if (error.code === 'PGRST202' || error.code === '42883') return new CoachFailure('not_installed');
  if (isNetworkMessage(error.message)) return new CoachFailure('network');
  return new CoachFailure('unknown', error.message);
}

interface Rpc { rpc(fn: string, args?: object): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> }

/**
 * Partie coach dans Supabase : invitations par fonctions SQL (`scripts/sql/2026-12-19_coach.sql`),
 * notes privées et séances vues par tables (RLS : coach seul, pendant le lien), rôle dans les
 * métadonnées du compte. `athleteData` construit les dépôts filtrés sur l'athlète.
 */
export function createCoachRepo(client: SupabaseClient, db: Db, athleteData: (athleteId: Id) => TrainingData): CoachRepo {
  const rpc = async (fn: string, args?: object): Promise<unknown> => {
    let res: Awaited<ReturnType<Rpc['rpc']>>;
    try {
      res = await (client as unknown as Rpc).rpc(fn, args);
    } catch (e) {
      throw new CoachFailure(e instanceof TypeError ? 'network' : 'unknown', e instanceof Error ? e.message : String(e));
    }
    if (res.error) throw coachFailure(res.error);
    return res.data;
  };

  /** Compte connecté, `null` si déconnecté ; un échec de lecture n'est jamais pris pour une déconnexion. */
  const currentUser = async (): Promise<User | null> => {
    const { data, error } = await client.auth.getUser();
    if (error && !isAuthSessionMissingError(error)) {
      throw !error.status || isNetworkMessage(error.message) ? new CoachFailure('network') : new CoachFailure('unknown', error.message);
    }
    return data.user;
  };
  const signedIn = async (): Promise<User> => {
    const user = await currentUser();
    if (!user) throw new NetworkError('Session expirée.');
    return user;
  };

  const cache = new Map<Id, TrainingData>();

  return {
    async isCoach() {
      return (await currentUser())?.user_metadata.coach === true;
    },
    async setCoach(on) {
      const { error } = await client.auth.updateUser({ data: { coach: on } });
      if (error) throw isNetworkMessage(error.message) ? new CoachFailure('network') : new CoachFailure('unknown', error.message);
    },
    links: async () => parseLinks(await rpc('coach_links_mine')),
    invite: async (email) => { await rpc('coach_invite', { p_email: email }); },
    cancel: async (linkId) => { await rpc('coach_cancel_invite', { p_link: linkId }); },
    respond: async (linkId, accept, consent) => { await rpc('coach_respond', { p_link: linkId, p_accept: accept, p_consent: consent }); },
    end: async (linkId) => { await rpc('coach_end_link', { p_link: linkId }); },

    async notes(athleteId) {
      const ctx = 'Lecture des notes du coach';
      const { data, error } = await run(db.from('coach_athlete_notes').select('notes').eq('athlete_id', athleteId), ctx);
      if (error) {
        if (isSchemaGap(error)) throw new CoachFailure('not_installed');
        throw coachFailure(error);
      }
      const row = Array.isArray(data) ? (data[0] as { notes?: unknown } | undefined) : undefined;
      return typeof row?.notes === 'string' ? row.notes : '';
    },
    async saveNotes(athleteId, notes) {
      const me = await signedIn();
      await must(db.from('coach_athlete_notes').upsert([{
        coach_id: me.id, athlete_id: athleteId, notes: notes.trim(), updated_at: new Date().toISOString(),
      }], { onConflict: 'coach_id,athlete_id' }), 'Sauvegarde des notes du coach');
    },
    async seen(athleteId) {
      const ctx = 'Lecture des séances vues';
      const { data, error } = await run(db.from('coach_seen').select('session_key').eq('athlete_id', athleteId), ctx);
      if (error) {
        if (isSchemaGap(error)) return [];
        throw coachFailure(error);
      }
      return Array.isArray(data)
        ? (data as { session_key?: unknown }[]).map((r) => r.session_key).filter((k): k is string => typeof k === 'string')
        : [];
    },
    async markSeen(athleteId, keys) {
      if (keys.length === 0) return;
      const me = await signedIn();
      const coachId = me.id;
      await must(db.from('coach_seen').upsert(
        keys.map((k) => ({ coach_id: coachId, athlete_id: athleteId, session_key: k })),
        { onConflict: 'coach_id,athlete_id,session_key' },
      ), 'Marquage « vu »');
    },
    async feedback(athleteId) {
      const ctx = 'Lecture des retours';
      const { data, error } = await run(
        db.from('coach_feedback').select('session_key, text, coach_name, updated_at').eq('athlete_id', athleteId), ctx);
      if (error) {
        if (isSchemaGap(error)) return [];
        throw coachFailure(error);
      }
      return parseFeedback(data);
    },
    async sendFeedback(athleteId, sessionKey, text) {
      const me = await signedIn();
      const meta = me.user_metadata as { name?: unknown };
      const coachName = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : (me.email ?? '');
      const now = new Date().toISOString();
      await must(db.from('coach_feedback').upsert([{
        coach_id: me.id, athlete_id: athleteId, session_key: sessionKey, text: text.trim(), coach_name: coachName, updated_at: now,
      }], { onConflict: 'coach_id,athlete_id,session_key' }), 'Envoi du retour');
      await must(db.from('coach_seen').upsert(
        [{ coach_id: me.id, athlete_id: athleteId, session_key: sessionKey }],
        { onConflict: 'coach_id,athlete_id,session_key' },
      ), 'Marquage « vu »');
    },
    async myFeedback() {
      const me = await currentUser();
      if (!me) return [];
      const ctx = 'Lecture des retours du coach';
      const { data, error } = await run(
        db.from('coach_feedback').select('session_key, text, coach_name, updated_at').eq('athlete_id', me.id), ctx);
      if (error) {
        if (isSchemaGap(error)) return [];
        throw coachFailure(error);
      }
      return parseFeedback(data);
    },
    athlete(athleteId) {
      let data = cache.get(athleteId);
      if (!data) {
        data = coachView(athleteData(athleteId));
        cache.set(athleteId, data);
      }
      return data;
    },
  };
}
