/* Point d'entrée des écrans pour les données serveur (TanStack Query). */
export { BackendProvider, useBackend } from '../context';
export {
  failedCount, flush, MOCK_QUEUE_KEYS, OFFLINE_QUEUE_CORRUPT_KEY, OFFLINE_QUEUE_FAILED_KEY, pendingCount, queueKeysFor, resendArchived,
  queueStatus, SUPABASE_QUEUE_KEYS, useOfflineQueueStatus, useOfflineQueueSync,
  type FlushResult, type OfflineQueueStatus, type QueueKeys,
} from '../offlineQueue';
export { SUPABASE_LOCAL_KEYS } from '../supabase/localKeys';
export { archiveCount } from '../shared/storage';
export { queryKeys } from './keys';
export { retryFailed } from './retry';
export { useCreateExercise, useDeleteExercise, useExercises, useUpdateExercise, type UpdateExerciseVars } from './exercises';
export { useDeleteSession, useSaveSession, useSessions, type SaveSessionVars } from './sessions';
export {
  useAddPerformances,
  useHistoryIndex,
  usePerformances,
  useRemovePerformances,
  useUpdatePerformances,
  type AddPerformancesResult,
} from './performances';
export { useSaveCoachNotes, type SaveCoachNotesVars } from './coachNotes';
export { useAdvice, useSaveAdvice } from './advice';
export { useCycleState, useSaveCycleState } from './cycles';
export { useSaveWeekPlan, useWeekPlan } from './weekPlan';
export { useJournal, useSaveJournal, useTracking } from './journal';
export { useCheckins, useSaveCheckin } from './checkins';
export { useAddCaptures, useCaptures, useRemoveCapture, type AddCapturesVars } from './nutrition';
export { useResetBackend } from './reset';
export {
  coachKeys, useAthleteNotes, useCancelInvite, useCoachDemo, useCoachLinks, useCoachRole, useEndCoachLink, useInviteAthlete,
  useAthleteFeedback, useMarkSeen, useMyFeedback, useRespondInvite, useSaveAthleteNotes, useSeenSessions, useSendFeedback,
  useSetCoachRole,
} from './coach';
export { useAppPath, useCoachRoot, useViewer, ViewerProvider, type CoachViewer } from '../viewer';
