import { isInviteAlive, MAX_PENDING_INVITES, normalizeEmail, type CoachLink, type SessionFeedback } from '../../domain/coach';
import type { Id } from '../../domain/model';
import { CoachFailure, type AuthRepo, type CoachRepo, type TrainingData } from '../ports';
import { coachView } from '../shared/coachView';
import { mockAccount } from './auth.repo';
import { createMockContext, task, type MockOptions } from './db';
import { todayIso } from '../../domain/dates';
import { DEMO_COACH, prefixedStorage } from './demoAthlete';
import { buildRosterSeed, DEMO_PENDING, DEMO_ROSTER, rosterFeedback, rosterSeen } from './demoRoster';
import { createMockTraining } from './training';

const KEY = 'mock_coach_v1';
const rosterPrefix = (athleteId: Id): string => `mock_athlete:${athleteId}:`;

interface State {
  coaches: Id[];
  links: CoachLink[];
  /** `coachId|athleteId` → notes privées. */
  notes: Record<string, string>;
  /** `coachId|athleteId` → clés des séances vues. */
  seen: Record<string, string[]>;
  /** `coachId|athleteId` → retours écrits, un par séance. */
  feedback: Record<string, SessionFeedback[]>;
}

const empty = (): State => ({ coaches: [], links: [], notes: {}, seen: {}, feedback: {} });

/**
 * Partie coach de la démo locale : mêmes règles que Supabase (8 invitations, 14 jours, un seul coach,
 * consentement obligatoire). Tous les comptes démo partagent la même base : un athlète démo
 * réel (autre compte) est vu sur cette base ; chaque athlète de l'équipe fictive a la sienne.
 */
export function createMockCoachRepo(storage: Storage, auth: AuthRepo, opts: MockOptions = {}): CoachRepo {
  const now = opts.now ?? (() => new Date());
  const read = (): State => {
    try {
      const parsed = JSON.parse(storage.getItem(KEY) ?? 'null') as State | null;
      return parsed && Array.isArray(parsed.links) ? { ...empty(), ...parsed } : empty();
    } catch {
      return empty();
    }
  };
  const write = (s: State): void => {
    storage.setItem(KEY, JSON.stringify(s));
  };
  const me = () => {
    const user = auth.snapshot();
    if (!user) throw new CoachFailure('unknown', 'non connecté');
    return user;
  };
  const expire = (s: State): State => ({
    ...s,
    links: s.links.map((l) => (l.status === 'pending' && !isInviteAlive(l, now()) ? { ...l, status: 'expired' } : l)),
  });
  const update = (fn: (s: State) => State): void => {
    write(fn(expire(read())));
  };
  const genId = (): Id => `link-${String(Date.now())}-${Math.random().toString(16).slice(2)}`;
  const pair = (coachId: Id, athleteId: Id): string => `${coachId}|${athleteId}`;
  const athletes = new Map<Id, TrainingData>();

  return {
    isCoach: () => task(() => read().coaches.includes(me().id)),
    setCoach: (on) => task(() => {
      const id = me().id;
      update((s) => ({ ...s, coaches: on ? [...new Set([...s.coaches, id])] : s.coaches.filter((c) => c !== id) }));
    }),
    links: () => task(() => {
      const user = me();
      const s = expire(read());
      write(s);
      const live = (l: CoachLink) => l.status === 'active' || l.status === 'pending';
      return {
        asCoach: s.links.filter((l) => l.coachId === user.id && live(l)),
        asAthlete: s.links.filter((l) =>
          (l.status === 'active' && l.athleteId === user.id)
          || (l.status === 'pending' && l.invitedEmail === user.email.toLowerCase())),
      };
    }),
    invite: (raw) => task(() => {
      const user = me();
      const email = normalizeEmail(raw);
      if (!email) throw new CoachFailure('not_found');
      if (email === user.email.toLowerCase()) throw new CoachFailure('self');
      const s = expire(read());
      const mine = s.links.filter((l) => l.coachId === user.id);
      if (mine.filter((l) => l.status === 'pending').length >= MAX_PENDING_INVITES) throw new CoachFailure('too_many');
      const linked = mine.some((l) => (l.status === 'pending' || l.status === 'active') && l.invitedEmail === email);
      if (linked) throw new CoachFailure('already_linked');
      const link: CoachLink = {
        id: genId(), status: 'pending', coachId: user.id, coachName: user.name, coachEmail: user.email,
        athleteId: null, athleteName: '', invitedEmail: email, createdAt: now().toISOString(), consentAt: null,
      };
      write({ ...s, links: [...s.links, link] });
    }),
    cancel: (linkId) => task(() => {
      const user = me();
      const s = expire(read());
      const link = s.links.find((l) => l.id === linkId && l.coachId === user.id && l.status === 'pending');
      if (!link) throw new CoachFailure('not_found');
      write({ ...s, links: s.links.map((l) => (l.id === linkId ? { ...l, status: 'cancelled' as const } : l)) });
    }),
    respond: (linkId, accept, consent) => task(() => {
      const user = me();
      const s = expire(read());
      const link = s.links.find((l) => l.id === linkId && l.status === 'pending' && l.invitedEmail === user.email.toLowerCase());
      if (!link) throw new CoachFailure('not_found');
      if (!accept) {
        write({ ...s, links: s.links.map((l) => (l.id === linkId ? { ...l, status: 'refused' as const } : l)) });
        return;
      }
      if (link.coachId === user.id) throw new CoachFailure('self');
      if (!consent) throw new CoachFailure('consent');
      if (s.links.some((l) => l.status === 'active' && l.athleteId === user.id)) throw new CoachFailure('already_coached');
      write({
        ...s,
        links: s.links.map((l) => (l.id === linkId
          ? { ...l, status: 'active' as const, athleteId: user.id, athleteName: user.name, consentAt: now().toISOString() }
          : l)),
      });
    }),
    end: (linkId) => task(() => {
      const user = me();
      const s = read();
      const link = s.links.find((l) => l.id === linkId && l.status === 'active' && (l.coachId === user.id || l.athleteId === user.id));
      if (!link?.athleteId) throw new CoachFailure('not_found');
      const key = pair(link.coachId, link.athleteId);
      const notes = Object.fromEntries(Object.entries(s.notes).filter(([k]) => k !== key));
      const seen = Object.fromEntries(Object.entries(s.seen).filter(([k]) => k !== key));
      write({ ...s, notes, seen, links: s.links.map((l) => (l.id === linkId ? { ...l, status: 'ended' as const } : l)) });
    }),
    notes: (athleteId) => task(() => read().notes[pair(me().id, athleteId)] ?? ''),
    saveNotes: (athleteId, notes) => task(() => {
      const key = pair(me().id, athleteId);
      update((s) => ({ ...s, notes: { ...s.notes, [key]: notes.trim() } }));
    }),
    seen: (athleteId) => task(() => read().seen[pair(me().id, athleteId)] ?? []),
    markSeen: (athleteId, keys) => task(() => {
      const key = pair(me().id, athleteId);
      update((s) => ({ ...s, seen: { ...s.seen, [key]: [...new Set([...(s.seen[key] ?? []), ...keys])] } }));
    }),
    feedback: (athleteId) => task(() => read().feedback[pair(me().id, athleteId)] ?? []),
    sendFeedback: (athleteId, sessionKey, text) => task(() => {
      const user = me();
      const key = pair(user.id, athleteId);
      const entry: SessionFeedback = { sessionKey, text: text.trim(), coachName: user.name || user.email, updatedAt: now().toISOString() };
      update((s) => ({
        ...s,
        feedback: { ...s.feedback, [key]: [...(s.feedback[key] ?? []).filter((f) => f.sessionKey !== sessionKey), entry] },
        seen: { ...s.seen, [key]: [...new Set([...(s.seen[key] ?? []), sessionKey])] },
      }));
    }),
    myFeedback: () => task(() => {
      const id = me().id;
      return Object.entries(read().feedback).filter(([k]) => k.endsWith(`|${id}`)).flatMap(([, list]) => list);
    }),
    athlete(athleteId) {
      let data = athletes.get(athleteId);
      if (!data) {
        // Athlète de l'équipe démo : sa propre base ; un autre compte démo partage la base commune.
        const profile = DEMO_ROSTER.find((r) => r.id === athleteId);
        const ctx = profile
          ? createMockContext(prefixedStorage(storage, rosterPrefix(athleteId)), { ...opts, seed: buildRosterSeed(profile) })
          : createMockContext(storage, opts);
        data = coachView(createMockTraining(ctx));
        athletes.set(athleteId, data);
      }
      return data;
    },
    demo: {
      addAthletes: () => task(() => {
        const user = me();
        const at = now();
        const today = todayIso(at);
        const ago = (days: number): string => new Date(at.getTime() - days * 86_400_000).toISOString();
        // Rechargée à chaque appui : données recalées sur aujourd'hui, programme d'origine.
        for (const r of DEMO_ROSTER) {
          prefixedStorage(storage, rosterPrefix(r.id)).clear();
          athletes.delete(r.id);
        }
        const ids = new Set(DEMO_ROSTER.map((r) => r.id));
        const emails = new Set(DEMO_PENDING.map((i) => i.email));
        update((s) => {
          const kept = s.links.filter((l) => !(l.coachId === user.id
            && ((l.athleteId !== null && ids.has(l.athleteId)) || (l.status === 'pending' && emails.has(l.invitedEmail)))));
          const base = { coachId: user.id, coachName: user.name, coachEmail: user.email };
          const active: CoachLink[] = DEMO_ROSTER.map((r) => ({
            ...base, id: `link-${r.id}`, status: 'active', athleteId: r.id, athleteName: r.name, invitedEmail: r.email,
            createdAt: ago(r.linkedDaysAgo + 1), consentAt: ago(r.linkedDaysAgo),
          }));
          const pending: CoachLink[] = DEMO_PENDING.map((i) => ({
            ...base, id: `link-invite-${i.email}`, status: 'pending', athleteId: null, athleteName: '', invitedEmail: i.email,
            createdAt: ago(i.daysAgo), consentAt: null,
          }));
          const notes = { ...s.notes };
          const seen = { ...s.seen };
          const feedback = { ...s.feedback };
          for (const r of DEMO_ROSTER) {
            const key = pair(user.id, r.id);
            if (r.notes) notes[key] = r.notes;
            else Reflect.deleteProperty(notes, key);
            seen[key] = rosterSeen(r, today);
            feedback[key] = rosterFeedback(r, today).map((f) => ({
              sessionKey: f.sessionKey, text: f.text, coachName: user.name || user.email, updatedAt: ago(f.daysAgo),
            }));
          }
          return {
            ...s, coaches: [...new Set([...s.coaches, user.id])], links: [...kept, ...active, ...pending], notes, seen, feedback,
          };
        });
      }),
      receiveInvite: () => task(() => {
        const user = me();
        update((s) => {
          const email = user.email.toLowerCase();
          if (s.links.some((l) => l.coachId === DEMO_COACH.id && l.invitedEmail === email && l.status === 'pending')) return s;
          const link: CoachLink = {
            id: genId(), status: 'pending', coachId: DEMO_COACH.id, coachName: DEMO_COACH.name, coachEmail: DEMO_COACH.email,
            athleteId: null, athleteName: mockAccount(storage, email)?.name ?? '', invitedEmail: email,
            createdAt: now().toISOString(), consentAt: null,
          };
          return { ...s, links: [...s.links, link] };
        });
      }),
    },
  };
}
