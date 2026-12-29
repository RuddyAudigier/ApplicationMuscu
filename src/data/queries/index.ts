/* Point d'entrée des écrans pour les données serveur (TanStack Query). */
export { BackendProvider, useBackend } from '../context';
export {
  flush, queueKeysFor, resendArchived,
  queueStatus, SUPABASE_QUEUE_KEYS, useOfflineQueueStatus, useOfflineQueueSync,
  type FlushResult,
} from '../offlineQueue';
export { SUPABASE_LOCAL_KEYS } from '../supabase/localKeys';
export { archiveCount } from '../shared/storage';
export { queryKeys } from './keys';
export { retryFailed } from './retry';
export {
  useCreateExercise,
  useCreateExercises,
  useDeleteExercise,
  useExercises,
  useUpdateExercise,
  type CreateExercisesResult,
} from './exercises';
export { useDeleteSession, useSaveSession, useSessions } from './sessions';
export {
  useAddPerformances,
  useHistoryIndex,
  usePerformances,
  useRemovePerformances,
  useUpdatePerformances,
} from './performances';
export { useSaveCoachNotes } from './coachNotes';
export { useAdvice, useSaveAdvice } from './advice';
export { useCycleState, useSaveCycleState } from './cycles';
export { useSaveWeekPlan, useWeekPlan } from './weekPlan';
export { useJournal, useSaveJournal, useTracking } from './journal';
export { useCheckins, useSaveCheckin } from './checkins';
export { useAddCaptures, useCaptures, useRemoveCapture } from './nutrition';
export { useResetBackend } from './reset';
export {
  useAthleteNotes, useCancelInvite, useCoachDemo, useCoachLinks, useCoachRole, useEndCoachLink, useInviteAthlete,
  useAthleteFeedback, useMarkSeen, useMyFeedback, useRespondInvite, useSaveAthleteNotes, useSeenSessions, useSendFeedback,
  useSetCoachRole,
} from './coach';
export { useAppPath, useViewer, ViewerProvider, type CoachViewer } from '../viewer';
