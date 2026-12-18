import { isInviteAlive, MAX_PENDING_INVITES, normalizeEmail, type CoachLink, type CoachLinkStatus } from '../../domain/coach';
import type { Id } from '../../domain/model';
import { CoachFailure, type AuthRepo, type CoachRepo, type TrainingData } from '../ports';
import { coachView } from '../shared/coachView';
import { mockAccount } from './auth.repo';
import { createMockContext, task, type MockOptions } from './db';
import { buildDemoAthleteSeed, DEMO_ATHLETE, DEMO_COACH, prefixedStorage } from './demoAthlete';
import { createMockTraining } from './training';

const KEY = 'mock_coach_v1';

interface State {
  coaches: Id[];
  links: CoachLink[];
  /** `coachId|athleteId` → notes privées. */
  notes: Record<string, string>;
  /** `coachId|athleteId` → clés des séances vues. */
  seen: Record<string, string[]>;
}

const empty = (): State => ({ coaches: [], links: [], notes: {}, seen: {} });

/**
 * Partie coach de la démo locale : mêmes règles que Supabase (8 invitations, 14 jours, un seul coach,
 * consentement obligatoire). Tous les comptes démo partagent la même base : un athlète démo
 * réel (autre compte) est vu sur cette base ; Léa, athlète fictive, a la sienne.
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
    links: s.links.map((l) => (l.status === 'pending' && !isInviteAlive(l, now()) ? { ...l, status: 'expired' as CoachLinkStatus } : l)),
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
    athlete(athleteId) {
      let data = athletes.get(athleteId);
      if (!data) {
        // Léa a sa propre base ; un autre compte démo partage la base commune.
        const ctx = athleteId === DEMO_ATHLETE.id
          ? createMockContext(prefixedStorage(storage, 'mock_athlete:'), { ...opts, seed: buildDemoAthleteSeed })
          : createMockContext(storage, opts);
        data = coachView(createMockTraining(ctx));
        athletes.set(athleteId, data);
      }
      return data;
    },
    demo: {
      addAthlete: () => task(() => {
        const user = me();
        update((s) => {
          if (s.links.some((l) => l.coachId === user.id && l.athleteId === DEMO_ATHLETE.id && l.status === 'active')) return s;
          const at = now().toISOString();
          const link: CoachLink = {
            id: genId(), status: 'active', coachId: user.id, coachName: user.name, coachEmail: user.email,
            athleteId: DEMO_ATHLETE.id, athleteName: DEMO_ATHLETE.name, invitedEmail: DEMO_ATHLETE.email, createdAt: at, consentAt: at,
          };
          return { ...s, coaches: [...new Set([...s.coaches, user.id])], links: [...s.links, link] };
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
