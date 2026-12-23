import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { cycleStatus, defaultCycleState } from '@/domain/cycles';
import { firstName } from '@/domain/coach';
import { longDate, todayIso } from '@/domain/dates';
import type { CycleId } from '@/domain/model';
import { normalizeVariantName } from '@/domain/names';
import { formatWeight } from '@/domain/numbers';
import { latestPrs } from '@/domain/records';
import { plural } from '@/domain/text';
import { DEFAULT_VARIANT, variantLabel } from '@/domain/variants';
import { useSession } from '@/features/auth';
import { NutritionHomeCard } from '@/features/nutrition';
import { SleepHomeCard } from '@/features/sleep';
import { useCycleState, useExercises, usePerformances, useSessions, useTracking, useWeekPlan, retryFailed } from '@/data/queries';
import { useStartWorkout, loadActiveWorkout, loadLastReport } from '@/features/workout';
import { cx, ErrorNotice, Icon, iconButtonClasses, PageHeader, SectionTitle, Skeleton } from '@/ui';
import { PR_LABEL, relativeDay, weekSegments, type WeekSegment } from './homeLogic';
import styles from './HomeScreen.module.css';
import { CoachInviteCard, CoachUpdatesCards } from './CoachHomeCard';
import { ActiveCard, SessionCard, type Query } from './SessionCard';
import { HomeStats } from './HomeStats';
import { GettingStarted } from './GettingStarted';
import { MonthCalendar } from './MonthCalendar';

/** Frise des semaines par cycle, avec le remplissage de la semaine en cours. */
function Timeline({ segments }: { segments: WeekSegment[] }) {
  const current = segments.find((s) => s.status === 'current');
  // Semaines restantes du bloc en cours = segments consécutifs du même cycle en tête de frise.
  const changeAt = segments.findIndex((s) => s.cycle !== current?.cycle);
  const left = changeAt === -1 ? segments.length : changeAt;
  const future = segments.find((s) => s.cycle !== current?.cycle);
  const label = [
    current && `cycle ${current.cycle} en cours, ${left > 1 ? `${String(left)} semaines restantes` : 'dernière semaine'}`,
    future && `puis cycle ${future.cycle}`,
  ].filter(Boolean).join(', ');
  return (
    <div
      className={styles.timeline}
      role="img"
      aria-label={`Frise des cycles : ${label}`}
      style={{ gridTemplateColumns: `repeat(${String(segments.length)}, minmax(0, 1fr))` }}
    >
      {segments.map((s, i) => (
        <div key={i} className={styles.segment} data-status={s.status}>
          <span className={styles.bar} style={{ '--fill': `${String(Math.round(s.fill * 100))}%` } as CSSProperties} />
          <span className={styles.segmentLabel}>{s.cycle}</span>
        </div>
      ))}
    </div>
  );
}

/** Accueil : séance du jour ou en cours, sommeil, dernier compte rendu, calendrier et cycle. */
export function HomeScreen() {
  const today = todayIso();
  const cycleQuery = useCycleState();
  const sessionsQuery = useSessions();
  const exercisesQuery = useExercises();
  const perfsQuery = usePerformances();
  const planQuery = useWeekPlan();
  const tracking = useTracking();
  const { user } = useSession();
  // Lus une seule fois par affichage de l'écran.
  const [active] = useState(loadActiveWorkout);
  const [lastReport] = useState(loadLastReport);
  // Rattrape aussi une séance terminée hors ligne dès que le journal est lisible (silencieux).
  const { ready, start } = useStartWorkout(true);

  // Défaut seulement si la requête a réussi sans état enregistré ; jamais en cas d'erreur (D8).
  const state = cycleQuery.isSuccess ? (cycleQuery.data ?? defaultCycleState(today)) : null;
  const status = state ? cycleStatus(state, today) : null;
  const segments = state && status ? weekSegments(state, today) : [];
  const cycle: Query<CycleId> = { ...cycleQuery, data: status?.current };
  const prs = useMemo(() => (perfsQuery.data ? latestPrs(perfsQuery.data, 3, { dataCapture: true }) : []), [perfsQuery.data]);

  return (
    <div className={styles.screen}>
      <h1 className="visually-hidden">Accueil</h1>
      <PageHeader
        overline={longDate(today)}
        decorative
        title={user?.name ? `Salut ${firstName(user.name)}` : <>mymuscle<span className={styles.dot}>.</span></>}
        actions={
          <Link to="/settings" aria-label="Réglages" title="Réglages" className={iconButtonClasses('surface')}>
            <Icon name="sliders" size={20} />
          </Link>
        }
      />

      <GettingStarted />

      <CoachInviteCard />
      <CoachUpdatesCards />

      <NutritionHomeCard today={today} />

      {active ? (
        <ActiveCard active={active} />
      ) : (
        <SessionCard
          cycle={cycle}
          cycleState={state}
          plan={planQuery.isPending ? undefined : (planQuery.data ?? null)}
          sessionsQuery={sessionsQuery}
          perfsQuery={perfsQuery}
          // Démarrage seulement journal fixé : sinon les échauffements seraient perdus en silence.
          exercisesQuery={{ ...exercisesQuery, isSuccess: exercisesQuery.isSuccess && ready }}
          today={today}
          onStart={start}
        />
      )}

      {state && perfsQuery.data && sessionsQuery.data && sessionsQuery.data.length > 0 && !planQuery.isPending && (
        <HomeStats perfs={perfsQuery.data} sessions={sessionsQuery.data} plan={planQuery.data ?? null} cycleState={state} today={today} />
      )}

      <section className={styles.cycle} aria-label="Cycle en cours" aria-busy={cycleQuery.isPending || undefined}>
        {cycleQuery.isError && (
          <ErrorNotice message="Impossible de charger ton cycle A/B. Vérifie ta connexion puis réessaie." onRetry={retryFailed(cycleQuery)} />
        )}
        {cycleQuery.isPending && (
          <>
            <span className="visually-hidden">Chargement du cycle…</span>
            <Skeleton height={65} />
            <Skeleton height={23} />
          </>
        )}
        {status && (
          <>
            <div className={styles.cycleRow}>
              <div className={styles.cycleMain}>
                <span className={styles.bigLetter} aria-hidden="true">{status.current}</span>
                <div className={styles.cycleTitles}>
                  <h2 className={styles.cycleName}>Cycle {status.current}</h2>
                  <span className={styles.muted}>Semaine {status.week} sur {status.weeks}</span>
                </div>
              </div>
              <p className={styles.switch}>
                Bascule vers {status.next}
                <br />
                <span className={styles.switchDays}>dans {plural(status.daysLeft, 'jour', 'jours')}</span>
              </p>
            </div>
            <Timeline segments={segments} />
          </>
        )}
      </section>

      {tracking.sleep && <SleepHomeCard today={today} cycleState={state} />}

      {lastReport && (
        <Link to="/report" className={styles.report}>
          <span className={styles.reportTitles}>
            <span className={styles.reportKicker}>Dernier compte rendu</span>
            <span className={styles.reportName}>{lastReport.title}</span>
          </span>
          <span className={styles.reportMeta}>
            {plural(lastReport.prCount, 'PR', 'PR')}
            <Icon name="chevron" size={18} />
          </span>
        </Link>
      )}

      {status && (
        <Link to="/bilan" className={cx(styles.review, status.daysLeft <= 3 && styles.reviewAccent)}>
          <span className={styles.reportTitles}>
            <span className={styles.reportKicker}>
              {status.daysLeft <= 1 ? 'Dernier jour du bloc' : status.daysLeft <= 3 ? `Fin du bloc dans ${plural(status.daysLeft, 'jour', 'jours')}` : 'Cycle ' + status.current}
            </span>
            <span className={styles.reportName}>Bilan du bloc</span>
          </span>
          <span className={styles.reportMeta}><Icon name="chevron" size={18} /></span>
        </Link>
      )}

      <Link to="/journal" className={styles.report}>
        <span className={styles.reportTitles}>
          <span className={styles.reportKicker}>Toutes tes séances</span>
          <span className={styles.reportName}>Journal</span>
        </span>
        <span className={styles.reportMeta}><Icon name="chevron" size={18} /></span>
      </Link>

      {state && perfsQuery.data && <MonthCalendar perfs={perfsQuery.data} cycleState={state} today={today} />}

      <section className={styles.prs} aria-labelledby="home-prs">
        <div className={styles.prsHead}>
          <SectionTitle id="home-prs">Derniers PR</SectionTitle>
          <Link to="/records" className={styles.seeAll}>Tout voir</Link>
        </div>
        {perfsQuery.isError ? (
          <ErrorNotice message="Impossible de charger tes performances : PR indisponibles." onRetry={retryFailed(perfsQuery)} />
        ) : prs.length === 0 ? (
          <p className={styles.prsEmpty}>
            {perfsQuery.isPending ? 'Chargement…' : 'Aucun PR pour l’instant. Ta prochaine séance en fera tomber.'}
          </p>
        ) : (
          <ul className={styles.prList}>
            {prs.map((pr) => {
              const variant = normalizeVariantName(pr.variantName) === normalizeVariantName(DEFAULT_VARIANT)
                ? ''
                : ` · ${variantLabel(pr.variantName)}`;
              return (
                <li key={pr.key} className={styles.prRow}>
                  <div className={styles.prTitles}>
                    <span className={styles.prName}>{pr.exerciseName}{variant}</span>
                    <span className={styles.prMeta}>{PR_LABEL[pr.kind]} · {relativeDay(pr.date, today)}</span>
                  </div>
                  <span className={styles.prValue}>
                    {pr.reps} × {formatWeight(pr.weight)}<span className={styles.prUnit}> kg</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
