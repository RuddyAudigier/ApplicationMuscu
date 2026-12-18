import type { Journal } from '../domain/journal';
import type { WeekPlan, CycleState, Exercise, ExerciseDraft, Session, SessionDraft, Performance, PerformanceInput, PerformancePatch, GeneralAdvice, Id } from '../domain/model';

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

/** Identifiants fixes du mode démo, affichés comme aide sur les écrans de compte. */
interface DemoInfo {
  email: string;
  password: string;
  /** Code accepté pour toute confirmation par e-mail. */
  code: string;
}

export interface DataBackend {
  kind: 'mock' | 'supabase';
  auth: AuthRepo;
  /** Présent seulement en démo locale. */
  demo?: DemoInfo;
  exercises: ExercisesRepo; sessions: SessionsRepo; performances: PerformancesRepo;
  coachNotes: CoachNotesRepo; advice: AdviceRepo; cycles: CyclesRepo; weekPlan: WeekPlanRepo;
  journal: JournalRepo;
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
