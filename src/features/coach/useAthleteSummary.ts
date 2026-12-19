import { useMemo } from 'react';
import { useCheckins, useCycleState, usePerformances, useSeenSessions, useSessions, useWeekPlan } from '@/data/queries';
import { checkinKey, type WeeklyCheckin } from '@/domain/checkin';
import { athleteSummary, type AthleteSummary } from '@/domain/coach';
import { defaultCycleState } from '@/domain/cycles';
import { todayIso } from '@/domain/dates';

/** Résumé d'un athlète (à appeler dans son `AthleteProvider`) : cycle, dernière séance, PR, manquées, à commenter. */
export function useAthleteSummary(athleteId: string): {
  summary: AthleteSummary | null;
  /** Bilans de la semaine envoyés (du plus récent au plus ancien) et ceux pas encore lus par le coach. */
  checkins: WeeklyCheckin[];
  newCheckins: WeeklyCheckin[];
  failed: boolean;
  retry: () => void;
} {
  const checkins = useCheckins();
  const today = todayIso();
  const perfs = usePerformances();
  const cycle = useCycleState();
  const plan = useWeekPlan();
  const sessions = useSessions();
  const seen = useSeenSessions(athleteId);
  const summary = useMemo(
    () => perfs.data && cycle.isSuccess && !plan.isPending && sessions.data && seen.data
      ? athleteSummary({
          perfs: perfs.data,
          cycleState: cycle.data ?? defaultCycleState(today),
          plan: plan.data ?? null,
          sessions: sessions.data,
          seen: seen.data,
          today,
        })
      : null,
    [perfs.data, cycle.isSuccess, cycle.data, plan.isPending, plan.data, sessions.data, seen.data, today],
  );
  const queries = [perfs, cycle, sessions, seen];
  const newCheckins = useMemo(
    () => (checkins.data && seen.data ? checkins.data.filter((c) => !seen.data.has(checkinKey(c.week))) : []),
    [checkins.data, seen.data],
  );
  return {
    summary,
    checkins: checkins.data ?? [],
    newCheckins,
    failed: queries.some((q) => q.isError),
    retry: () => {
      for (const q of queries) if (q.isError) void q.refetch();
    },
  };
}
