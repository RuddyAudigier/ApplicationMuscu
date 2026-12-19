import { useMutation, useQuery, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import type { CoachLinks, SessionFeedback } from '../../domain/coach';
import type { Id } from '../../domain/model';
import { useBackend } from '../context';
import type { CoachRepo } from '../ports';
import { useCoachRoot } from '../viewer';
import { onlineOnly, requireOnline } from './online';

export const coachKeys = {
  role: ['coach', 'role'],
  links: ['coach', 'links'],
  notes: (athleteId: Id) => ['coach', 'notes', athleteId],
  seen: (athleteId: Id) => ['coach', 'seen', athleteId],
  feedback: (athleteId: Id) => ['coach', 'feedback', athleteId],
  myFeedback: ['coach', 'myFeedback'],
} as const;

/** Partie coach et cache du compte connecté, même depuis l'espace d'un athlète. */
function useCoach(): { coach: CoachRepo; client: QueryClient } {
  const root = useCoachRoot();
  const backend = useBackend();
  const client = useQueryClient();
  return root ?? { coach: backend.coach, client };
}

/** Rôle « Je suis coach ». */
export function useCoachRole(): UseQueryResult<boolean> {
  const { coach, client } = useCoach();
  return useQuery({ queryKey: coachKeys.role, queryFn: () => coach.isCoach() }, client);
}

export function useSetCoachRole(): UseMutationResult<void, Error, boolean> {
  const { coach, client } = useCoach();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline((on: boolean) => coach.setCoach(on)),
    onSuccess: (_v, on) => {
      client.setQueryData(coachKeys.role, on);
    },
  }, client);
}

/** Invitations et liens des deux côtés ; relus à chaque retour sur l'app (pas de notification). */
export function useCoachLinks(): UseQueryResult<CoachLinks> {
  const { coach, client } = useCoach();
  return useQuery({ queryKey: coachKeys.links, queryFn: () => coach.links(), staleTime: 30_000 }, client);
}

function useLinkMutation<V>(run: (coach: CoachRepo, vars: V) => Promise<void>): UseMutationResult<void, Error, V> {
  const { coach, client } = useCoach();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline((vars: V) => run(coach, vars)),
    onSettled: () => client.invalidateQueries({ queryKey: coachKeys.links }),
  }, client);
}

export const useInviteAthlete = () => useLinkMutation<string>((c, email) => c.invite(email));
export const useCancelInvite = () => useLinkMutation<Id>((c, id) => c.cancel(id));
export const useRespondInvite = () =>
  useLinkMutation<{ linkId: Id; accept: boolean; consent: boolean }>((c, v) => c.respond(v.linkId, v.accept, v.consent));
export const useEndCoachLink = () => useLinkMutation<Id>((c, id) => c.end(id));

/** Notes privées du coach sur un athlète. */
export function useAthleteNotes(athleteId: Id): UseQueryResult<string> {
  const { coach, client } = useCoach();
  return useQuery({ queryKey: coachKeys.notes(athleteId), queryFn: () => coach.notes(athleteId) }, client);
}

export function useSaveAthleteNotes(athleteId: Id): UseMutationResult<void, Error, string> {
  const { coach, client } = useCoach();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline((notes: string) => coach.saveNotes(athleteId, notes)),
    onSuccess: (_v, notes) => {
      client.setQueryData(coachKeys.notes(athleteId), notes.trim());
    },
  }, client);
}

/** Séances de l'athlète déjà vues par le coach (`date|séance`). */
export function useSeenSessions(athleteId: Id): UseQueryResult<Set<string>> {
  const { coach, client } = useCoach();
  return useQuery({
    queryKey: coachKeys.seen(athleteId),
    queryFn: async () => new Set(await coach.seen(athleteId)),
    // Hors espace coach (athlète inconnu) : rien à lire.
    enabled: athleteId !== '',
  }, client);
}

export function useMarkSeen(athleteId: Id): UseMutationResult<void, Error, string[]> {
  const { coach, client } = useCoach();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline((keys: string[]) => coach.markSeen(athleteId, keys)),
    onSuccess: (_v, keys) => {
      client.setQueryData<Set<string>>(coachKeys.seen(athleteId), (old) => new Set([...(old ?? []), ...keys]));
    },
  }, client);
}

/** Raccourcis de la démo locale (absents avec Supabase). */
export function useCoachDemo(): CoachRepo['demo'] {
  return useCoach().coach.demo;
}

/** Coach : retours écrits envoyés à un athlète (un par séance). */
export function useAthleteFeedback(athleteId: Id): UseQueryResult<SessionFeedback[]> {
  const { coach, client } = useCoach();
  return useQuery({ queryKey: coachKeys.feedback(athleteId), queryFn: () => coach.feedback(athleteId) }, client);
}

/** Coach : envoie le retour d'une séance entière ; elle passe en « vue ». */
export function useSendFeedback(athleteId: Id): UseMutationResult<void, Error, { sessionKey: string; text: string }> {
  const { coach, client } = useCoach();
  return useMutation({
    ...onlineOnly,
    mutationFn: requireOnline(({ sessionKey, text }: { sessionKey: string; text: string }) =>
      coach.sendFeedback(athleteId, sessionKey, text)),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: coachKeys.feedback(athleteId) }),
        client.invalidateQueries({ queryKey: coachKeys.seen(athleteId) }),
      ]);
    },
  }, client);
}

/** Athlète : retours reçus de son coach. */
export function useMyFeedback(): UseQueryResult<SessionFeedback[]> {
  const { coach, client } = useCoach();
  return useQuery({ queryKey: coachKeys.myFeedback, queryFn: () => coach.myFeedback() }, client);
}
