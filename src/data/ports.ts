import type { WeeklyCheckin } from '../domain/checkin';
import type { CoachLinks, SessionFeedback } from '../domain/coach';
import type { Journal } from '../domain/journal';
import type { NutritionCapture } from '../domain/nutrition';
import type { WeekPlan, CycleState, Exercise, ExerciseDraft, Session, SessionDraft, Performance, PerformanceInput, PerformancePatch, GeneralAdvice, Id, IsoDate } from '../domain/model';

export interface ExercisesRepo { list(): Promise<Exercise[]>; create(d: ExerciseDraft): Promise<Exercise>; update(id: Id, d: ExerciseDraft): Promise<Exercise>; remove(id: Id): Promise<void> }
export interface SessionsRepo { list(): Promise<Session[]>; create(d: SessionDraft): Promise<Session>; update(id: Id, d: SessionDraft): Promise<Session>; remove(id: Id): Promise<void> }
export interface PerformancesRepo {
  list(): Promise<Performance[]>; add(inputs: PerformanceInput[]): Promise<{ written: number }>;
  /** Corrige des séries enregistrées (reps, charge, RPE, variante), par id. */
  update(patches: { id: Id; patch: PerformancePatch }[]): Promise<void>;
  /** Supprime des séries enregistrées (record faux), par id. */
  remove(ids: Id[]): Promise<void>;
}
export interface CoachNotesRepo { listAll(): Promise<Record<Id, string>>; save(exerciseId: Id, notes: string): Promise<void> }
export interface AdviceRepo { get(): Promise<GeneralAdvice | null>; save(a: GeneralAdvice): Promise<void> }
/** État du cycle A/B en cours (singleton) ; `null` tant qu'il n'a jamais été réglé. */
export interface CyclesRepo { get(): Promise<CycleState | null>; save(s: CycleState): Promise<void> }
/** Semaine type + décalages ponctuels (singleton) ; `null` tant qu'elle n'a jamais été réglée. */
export interface WeekPlanRepo { get(): Promise<WeekPlan | null>; save(p: WeekPlan): Promise<void> }
/** Journal (singleton) : comptes rendus, notes de bloc, échauffements ; `null` tant qu'il n'a jamais été enregistré. */
export interface JournalRepo { get(): Promise<Journal | null>; save(j: Journal): Promise<void> }
/** Bilans de la semaine envoyés au coach (un par semaine, réenvoi = mise à jour). */
export interface CheckinsRepo { list(): Promise<WeeklyCheckin[]>; save(c: WeeklyCheckin): Promise<void> }
/** Captures nutrition, jour par jour (plusieurs par jour). */
export interface NutritionRepo {
  /**
   * Captures des jours `from` à `to` compris. `linkSeconds` : durée de vie des liens d'affichage
   * (l'image est privée ; chaque lecture donne de nouveaux liens).
   */
  list(from: IsoDate, to: IsoDate, linkSeconds?: number): Promise<NutritionCapture[]>;
  /** Ajoute une image (déjà réduite) à un jour. */
  add(day: IsoDate, image: Blob): Promise<void>;
  /** Supprime la capture et son image. */
  remove(id: Id): Promise<void>;
}
/** Compte connecté : `name` = prénom saisi à l'inscription (vide si inconnu). */
export interface AuthUser { id: Id; email: string; name: string }
/**
 * Comptes utilisateurs. Les erreurs levées sont des `AuthFailure` au message lisible.
 * Confirmation d'inscription et mot de passe oublié passent par un code reçu par e-mail
 * (pas de lien : l'APK n'a pas d'adresse web joignable depuis un e-mail).
 */
/** Session : compte connecté, suivi des changements, connexion et déconnexion. */
export interface SessionPort {
  /** Compte connu sans attente (démo locale) ; `undefined` = à lire via `current`. */
  snapshot(): AuthUser | null | undefined;
  current(): Promise<AuthUser | null>;
  onChange(listener: (user: AuthUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

/** Inscription confirmée par un code reçu par e-mail. */
export interface SignUpPort {
  /**
   * `needsConfirmation` : compte créé, à valider avec le code reçu par e-mail (`confirmSignUp`).
   * Appelé seulement après acceptation de la politique de confidentialité : la date est enregistrée sur le compte.
   */
  signUp(name: string, email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  /** Valide l'inscription avec le code reçu ; le compte est ensuite connecté. */
  confirmSignUp(email: string, code: string): Promise<void>;
  resendSignUpCode(email: string): Promise<void>;
}

/** Mot de passe : oubli (code par e-mail) et changement. */
export interface PasswordPort {
  /** Envoie un code de réinitialisation (même réponse que le compte existe ou non). */
  sendPasswordReset(email: string): Promise<void>;
  /** Vérifie le code « mot de passe oublié » : le compte est connecté (et le code consommé), reste `updatePassword`. */
  verifyRecoveryCode(email: string, code: string): Promise<void>;
  /** Compte connecté : nouveau mot de passe. */
  updatePassword(password: string): Promise<void>;
}

/** Compte lui-même : suppression définitive. */
export interface AccountPort {
  /** Efface définitivement toutes les données du compte connecté puis le compte lui-même. */
  deleteAccount(): Promise<void>;
}

/** Comptes d'un backend : chaque écran ne dépend que de la partie qu'il utilise. */
export interface AuthRepo extends SessionPort, SignUpPort, PasswordPort, AccountPort {}

/** Données d'entraînement d'un compte (le sien, ou celui d'un athlète vu par son coach). */
export interface TrainingData {
  exercises: ExercisesRepo; sessions: SessionsRepo; performances: PerformancesRepo;
  coachNotes: CoachNotesRepo; advice: AdviceRepo; cycles: CyclesRepo; weekPlan: WeekPlanRepo;
  journal: JournalRepo; checkins: CheckinsRepo; nutrition: NutritionRepo;
}

/**
 * Partie coach : rôle, invitations et liens coach ↔ athlète, notes privées du coach, séances vues.
 * Les erreurs métier sont des `CoachFailure` au code lisible.
 */
export interface CoachRepo {
  /** Rôle « Je suis coach » du compte connecté. */
  isCoach(): Promise<boolean>;
  setCoach(on: boolean): Promise<void>;
  /** Liens en attente (non expirés) et actifs, côté coach et côté athlète. */
  links(): Promise<CoachLinks>;
  /** Invite un athlète par son e-mail ; même réponse que le compte existe ou non. */
  invite(email: string): Promise<void>;
  /** Coach : annule une invitation en attente. */
  cancel(linkId: Id): Promise<void>;
  /** Athlète : accepte (consentement explicite obligatoire) ou refuse une invitation. */
  respond(linkId: Id, accept: boolean, consent: boolean): Promise<void>;
  /** Coach ou athlète : met fin au lien, effet immédiat. */
  end(linkId: Id): Promise<void>;
  /** Notes privées du coach sur un athlète (jamais visibles de l'athlète). */
  notes(athleteId: Id): Promise<string>;
  saveNotes(athleteId: Id, notes: string): Promise<void>;
  /** Clés des séances de l'athlète marquées « vues » par le coach (`date|séance`). */
  seen(athleteId: Id): Promise<string[]>;
  markSeen(athleteId: Id, keys: string[]): Promise<void>;
  /** Coach : retours écrits envoyés à un athlète, un par séance. */
  feedback(athleteId: Id): Promise<SessionFeedback[]>;
  /** Coach : envoie (ou corrige) le retour d'une séance ; la séance est marquée vue. */
  sendFeedback(athleteId: Id, sessionKey: string, text: string): Promise<void>;
  /** Athlète : retours reçus de son coach (gardés après la fin du lien). */
  myFeedback(): Promise<SessionFeedback[]>;
  /** Données d'un athlète suivi : lecture, et écriture du programme seulement (séances, exercices). */
  athlete(athleteId: Id): TrainingData;
  /** Démo locale seulement : raccourcis pour montrer la partie coach sans second appareil. */
  demo?: {
    /**
     * Coach : charge (ou recharge, recalée sur aujourd'hui) l'équipe fictive : dix athlètes liés avec
     * six semaines de données, deux invitations en attente, notes privées et séances déjà vues.
     */
    addAthletes(): Promise<void>;
    /** Athlète : reçoit une invitation d'un coach fictif. */
    receiveInvite(): Promise<void>;
  };
}

export type CoachErrorCode =
  | 'self' | 'too_many' | 'already_linked' | 'already_coached' | 'consent' | 'not_found' | 'not_installed' | 'network' | 'unknown';

const COACH_MESSAGES: Record<CoachErrorCode, string> = {
  self: 'Tu ne peux pas t’inviter toi-même.',
  too_many: 'Trop d’invitations en attente (8 au maximum). Annule-en une ou attends qu’elles expirent.',
  already_linked: 'Cette personne est déjà invitée ou suivie.',
  already_coached: 'Tu as déjà un coach. Mets fin à ce lien avant d’en accepter un autre.',
  consent: 'Coche la case de consentement pour accepter.',
  not_found: 'Invitation introuvable ou expirée.',
  not_installed: 'Partie coach pas encore installée sur le serveur (script SQL 2026-12-19_coach.sql).',
  network: 'Pas de réseau : réessaie avec une connexion.',
  unknown: 'Erreur inattendue. Réessaie dans un instant.',
};

/** Erreur de la partie coach, au message lisible. */
export class CoachFailure extends Error {
  override name = 'CoachFailure';
  readonly code: CoachErrorCode;
  constructor(code: CoachErrorCode, detail?: string) {
    super(code === 'unknown' && detail ? `${COACH_MESSAGES.unknown} (${detail})` : COACH_MESSAGES[code]);
    this.code = code;
  }
}

/** Identifiants fixes du mode démo, affichés comme aide sur les écrans de compte. */
interface DemoInfo {
  email: string;
  password: string;
  /** Code accepté pour toute confirmation par e-mail. */
  code: string;
}

export interface DataBackend extends TrainingData {
  kind: 'mock' | 'supabase';
  auth: AuthRepo;
  coach: CoachRepo;
  /** Présent seulement en démo locale. */
  demo?: DemoInfo;
  reset?: () => Promise<void>;
}
/** Erreur réseau (rejouable) vs validation (non rejouable). D8. */
export class NetworkError extends Error { override name = 'NetworkError' }
export { AuthFailure, type AuthErrorCode } from './authErrors';
/** Donnée refusée avant envoi (champ manquant, valeur invalide) : jamais rejouée. */
export class ValidationError extends Error { override name = 'ValidationError' }
/** Refus du serveur, avec statut HTTP et code Postgres/PostgREST quand connus (tri file hors-ligne). */
export class BackendError extends Error {
  override name = 'BackendError';
  readonly status: number | undefined;
  readonly code: string | undefined;
  constructor(message: string, info: { status?: number; code?: string } = {}) {
    super(message);
    this.status = info.status;
    this.code = info.code;
  }
}
