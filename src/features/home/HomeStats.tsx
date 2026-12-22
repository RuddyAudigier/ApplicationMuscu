import { useMemo } from 'react';
import { doneSessions } from '@/domain/sessions';
import { addDays, mondayOf } from '@/domain/dates';
import { currentBlock } from '@/domain/cycles';
import type { CycleState, Performance, Session, WeekPlan } from '@/domain/model';
import { hasSchedule, weekOccurrences } from '@/domain/planning';
import { latestPrs } from '@/domain/records';
import { StatTile } from '@/ui';
import styles from './HomeScreen.module.css';

/** Trois chiffres : séances de la semaine (sur celles prévues), PR du bloc en cours, séries de la semaine. */
export function HomeStats({ perfs, sessions, plan, cycleState, today }: {
  perfs: Performance[];
  sessions: Session[];
  plan: WeekPlan | null;
  cycleState: CycleState;
  today: string;
}) {
  const { done, planned, prs, series } = useMemo(() => {
    const monday = mondayOf(today);
    const week = doneSessions(perfs).filter((s) => s.date >= monday && s.date <= addDays(monday, 6));
    const start = currentBlock(cycleState, today).startedOn;
    return {
      done: week.length,
      planned: hasSchedule(plan)
        ? weekOccurrences(plan, sessions, cycleState, perfs, today).filter((o) => o.status !== 'skipped').length
        : 0,
      prs: latestPrs(perfs, Number.MAX_SAFE_INTEGER).filter((pr) => pr.date >= start && pr.date <= today).length,
      series: week.reduce((n, s) => n + s.series, 0),
    };
  }, [perfs, sessions, plan, cycleState, today]);
  return (
    <section className={styles.stats} aria-label="Ma semaine">
      <StatTile size="sm" value={planned > 0 ? `${String(done)}/${String(planned)}` : done} label={done > 1 || planned > 1 ? 'séances cette semaine' : 'séance cette semaine'} />
      <StatTile size="sm" value={prs} label="PR ce bloc" />
      <StatTile size="sm" value={series} label={series > 1 ? 'séries cette semaine' : 'série cette semaine'} />
    </section>
  );
}
