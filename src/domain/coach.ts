import { currentBlock, cycleStatus } from './cycles';
import { parseDateToIso } from './dates';
import type { CycleState, Id, IsoDate, IsoDateTime, Performance, Session, WeekPlan } from './model';
import { addDays, hasSchedule, weekOccurrences, type Occurrence } from './planning';
import { latestPrs, type RecentPr } from './records';

/** Invitations en attente au maximum par coach (anti-abus). */
export const MAX_PENDING_INVITES = 8;
/** Une invitation sans réponse expire au bout de ce nombre de jours. */
export const INVITE_TTL_DAYS = 14;
/** Fenêtre des « séances à commenter » (jours). */
export const REVIEW_WINDOW_DAYS = 14;

/**
 * Lien coach → athlète. `pending` : invitation envoyée ; `active` : acceptée ;
 * les autres statuts sont terminaux (un lien terminé ne se rouvre pas : nouvelle invitation).
 */
export type CoachLinkStatus = 'pending' | 'active' | 'refused' | 'cancelled' | 'ended' | 'expired';

export interface CoachLink {
  id: Id;
  status: CoachLinkStatus;
  coachId: Id;
  coachName: string;
  coachEmail: string;
  /** Connu dès l'acceptation (avant : seulement l'e-mail invité). */
  athleteId: Id | null;
  athleteName: string;
  invitedEmail: string;
  createdAt: IsoDateTime;
  /** Date du consentement explicite de l'athlète (données de santé comprises). */
  consentAt: IsoDateTime | null;
}

/** Liens du compte connecté, des deux côtés (invitations en attente et liens actifs). */
export interface CoachLinks {
  /** Côté coach : athlètes suivis et invitations envoyées. */
  asCoach: CoachLink[];
  /** Côté athlète : invitations reçues et coach actuel. */
  asAthlete: CoachLink[];
}

const DAY_MS = 86_400_000;

/** Invitation encore valable à `now` (14 jours). */
export function isInviteAlive(link: Pick<CoachLink, 'status' | 'createdAt'>, now: Date): boolean {
  if (link.status !== 'pending') return false;
  const created = Date.parse(link.createdAt);
  return Number.isFinite(created) && now.getTime() - created < INVITE_TTL_DAYS * DAY_MS;
}

/** Jours restants avant l'expiration d'une invitation (au moins 1 tant qu'elle vit). */
export function inviteDaysLeft(link: Pick<CoachLink, 'createdAt'>, now: Date): number {
  const created = Date.parse(link.createdAt);
  if (!Number.isFinite(created)) return 0;
  return Math.max(1, Math.ceil((created + INVITE_TTL_DAYS * DAY_MS - now.getTime()) / DAY_MS));
}

/** Nom affichable d'un compte : prénom, sinon la partie avant @ de l'e-mail. */
export function displayName(name: string, email: string): string {
  const n = name.trim();
  if (n) return n;
  const at = email.indexOf('@');
  return at > 0 ? email.slice(0, at) : email;
}

/** Prénom seul, pour les phrases (« Non suivi par Hugo »). */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/** E-mail saisi, normalisé (espaces, casse) ; `null` s'il n'a pas la forme d'une adresse. */
export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** Clé d'une séance de l'athlète : jour + nom de séance (une séance = un nom un jour donné). */
export const sessionKey = (date: IsoDate, sessionName: string): string => `${date}|${sessionName}`;

export interface DoneSession {
  date: IsoDate;
  sessionName: string;
  key: string;
  series: number;
  /** Exercices de la séance, dans l'ordre où ils ont été faits. */
  exercises: string[];
}

/** Retour écrit du coach sur une séance entière (pas par exercice). */
export interface SessionFeedback {
  /** Séance de l'athlète (`date|séance`). */
  sessionKey: string;
  text: string;
  coachName: string;
  updatedAt: IsoDateTime;
}

/** Séances faites (jour + nom), de la plus récente à la plus ancienne ; les PR saisis à la main n'en sont pas. */
export function doneSessions(perfs: Performance[]): DoneSession[] {
  const byKey = new Map<string, DoneSession>();
  for (const p of perfs) {
    if (p.isBaseline) continue;
    const date = parseDateToIso(p.performanceDate);
    if (date === null || !p.sessionName.trim()) continue;
    const key = sessionKey(date, p.sessionName);
    const found = byKey.get(key);
    if (found) {
      found.series += 1;
      if (!found.exercises.includes(p.exerciseName)) found.exercises.push(p.exerciseName);
    } else {
      byKey.set(key, { date, sessionName: p.sessionName, key, series: 1, exercises: [p.exerciseName] });
    }
  }
  return [...byKey.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.sessionName.localeCompare(b.sessionName)));
}

/** Séances des `days` derniers jours pas encore marquées « vues », les plus anciennes d'abord. */
export function sessionsToReview(perfs: Performance[], seen: ReadonlySet<string>, today: IsoDate, days = REVIEW_WINDOW_DAYS): DoneSession[] {
  const from = addDays(today, -(days - 1));
  return doneSessions(perfs)
    .filter((s) => s.date >= from && s.date <= today && !seen.has(s.key))
    .reverse();
}

/** Jours écoulés depuis `date` (0 = aujourd'hui). */
export function daysSince(date: IsoDate, today: IsoDate): number {
  const [y1 = 0, m1 = 1, d1 = 1] = date.split('-').map(Number);
  const [y2 = 0, m2 = 1, d2 = 1] = today.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

/** « aujourd'hui », « hier », « il y a 3 j ». */
export function agoLabel(date: IsoDate, today: IsoDate): string {
  const n = daysSince(date, today);
  if (n <= 0) return 'aujourd’hui';
  if (n === 1) return 'hier';
  return `il y a ${String(n)} j`;
}

/** Résumé d'un athlète pour le tableau de bord du coach. */
export interface AthleteSummary {
  cycle: CycleState['current'] | null;
  week: number | null;
  weeks: number | null;
  /** Jours avant la fin du bloc en cours. */
  daysLeft: number | null;
  lastSession: DoneSession | null;
  /** PR du bloc en cours (prises de données exclues). */
  blockPrs: RecentPr[];
  /** Séances prévues cette semaine (semaine type) et passées sans être faites ni sautées. */
  missed: Occurrence[];
  /** Fin de bloc proche (3 derniers jours) : bilan prêt à lire. */
  blockEnding: boolean;
  toReview: DoneSession[];
}

export function athleteSummary(input: {
  perfs: Performance[];
  cycleState: CycleState | null;
  plan: WeekPlan | null;
  sessions: Session[];
  seen: ReadonlySet<string>;
  today: IsoDate;
}): AthleteSummary {
  const { perfs, cycleState, plan, sessions, seen, today } = input;
  const status = cycleState ? cycleStatus(cycleState, today) : null;
  const done = doneSessions(perfs);
  const start = cycleState ? currentBlock(cycleState, today).startedOn : null;
  const blockPrs = start
    ? latestPrs(perfs, Number.MAX_SAFE_INTEGER).filter((pr) => pr.date >= start && pr.date <= today)
    : [];
  const missed = plan && cycleState && hasSchedule(plan)
    ? weekOccurrences(plan, sessions, cycleState, perfs, today).filter((o) => o.status === 'missed')
    : [];
  return {
    cycle: status?.current ?? null,
    week: status?.week ?? null,
    weeks: status?.weeks ?? null,
    daysLeft: status?.daysLeft ?? null,
    lastSession: done[0] ?? null,
    blockPrs,
    missed,
    blockEnding: status !== null && status.daysLeft <= 3,
    toReview: sessionsToReview(perfs, seen, today),
  };
}
