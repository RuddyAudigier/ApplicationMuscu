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
export interface DataBackend {
  kind: 'mock' | 'supabase';
  exercises: ExercisesRepo; sessions: SessionsRepo; performances: PerformancesRepo;
  coachNotes: CoachNotesRepo; advice: AdviceRepo; cycles: CyclesRepo; weekPlan: WeekPlanRepo;
  journal: JournalRepo;
  reset?: () => Promise<void>;
}
/** Erreur réseau (rejouable) vs validation (non rejouable). D8. */
export class NetworkError extends Error { override name = 'NetworkError' }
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
