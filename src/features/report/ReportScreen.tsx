import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAppPath, useExercises, useJournal, usePerformances, useViewer, retryFailed } from '@/data/queries';
import { isIsoDate } from '@/domain/dates';
import { doneSessions } from '@/domain/sessions';
import { reportFromHistory, sessionsOn } from '@/domain/report';
import { AthleteFeedback, CoachFeedbackPanel } from './CoachFeedback';
import { ReportView } from './ReportView';
import { buttonClasses, EmptyState, ErrorNotice, PageHeader, Pill, Skeleton, useGoBack } from '@/ui';
import { loadLastReport } from '@/features/workout';
import styles from './ReportScreen.module.css';

/** Compte rendu d'une séance passée : `/report?date=AAAA-MM-JJ` (+ `seance` si plusieurs ce jour-là). */
function PastReport({ date }: { date: string }) {
  const viewer = useViewer();
  const appPath = useAppPath();
  const [params, setParams] = useSearchParams();
  const perfs = usePerformances();
  const exercises = useExercises();
  const journal = useJournal();
  const logs = journal.data?.logs;
  const sessions = useMemo(
    () => (perfs.data && journal.data !== undefined ? sessionsOn(date, perfs.data, logs ?? []) : []),
    [date, perfs.data, journal.data, logs],
  );
  const wanted = params.get('seance');
  const session = sessions.find((s) => s.sessionName === wanted) ?? sessions[0] ?? null;
  const report = useMemo(
    () => session && perfs.data && exercises.data
      ? reportFromHistory(session, perfs.data, exercises.data, logs ?? [], journal.data?.setups)
      : null,
    [session, perfs.data, exercises.data, logs, journal.data?.setups],
  );
  const failed = [perfs, exercises, journal].filter((q) => q.isError);
  // Données présentes, même si une relecture en arrière-plan échoue : la saisie en cours reste affichée.
  const ready = perfs.data !== undefined && exercises.data !== undefined && journal.data !== undefined;
  const back = useGoBack(appPath('/'));

  if (ready && report && session) {
    const switcher = sessions.length > 1 ? (
      <div role="radiogroup" aria-label="Séance du jour" className={styles.sessionPills}>
        {sessions.map((s) => (
          <Pill
            key={s.sessionName}
            tone="accent"
            selected={s.sessionName === session.sessionName}
            onSelect={() => {
              setParams({ date, seance: s.sessionName }, { replace: true });
            }}
          >
            {s.sessionName}
          </Pill>
        ))}
      </div>
    ) : null;
    return (
      <ReportView
        key={`${date}|${session.sessionName}`}
        initial={report}
        past
        switcher={switcher}
        review={viewer ? <CoachFeedbackPanel date={date} sessionName={session.sessionName} /> : null}
        feedback={<AthleteFeedback date={date} sessionName={session.sessionName} />}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <PageHeader title="Compte rendu" onBack={back} />
      {failed.length > 0 ? (
        <ErrorNotice
          message="Impossible de retrouver cette séance. Vérifie ta connexion puis réessaie."
          onRetry={retryFailed(...failed)}
        />
      ) : !ready ? (
        <div aria-busy="true">
          <span className="visually-hidden">Chargement du compte rendu…</span>
          <Skeleton height={160} />
        </div>
      ) : (
        <EmptyState icon="list" title="Aucune séance ce jour-là" message="Aucune série ni compte rendu enregistré à cette date." />
      )}
    </div>
  );
}

/**
 * Compte rendu : d'une date passée (`?date=`), sinon le dernier de l'appareil.
 * Espace coach : jamais celui de l'appareil (c'est celui du coach), la dernière séance de l'athlète.
 */
export function ReportScreen() {
  const [params] = useSearchParams();
  const viewer = useViewer();
  const date = params.get('date');
  if (date !== null && isIsoDate(date)) return <PastReport date={date} />;
  if (viewer) return <LatestAthleteReport />;
  return <LastReport />;
}

/** Espace coach : compte rendu de la séance la plus récente de l'athlète. */
function LatestAthleteReport() {
  const navigate = useNavigate();
  const appPath = useAppPath();
  const perfs = usePerformances();
  const latest = useMemo(() => (perfs.data ? (doneSessions(perfs.data)[0] ?? null) : undefined), [perfs.data]);
  if (latest) return <PastReport date={latest.date} />;
  return (
    <div className={styles.screen}>
      <PageHeader
        title="Compte rendu"
        onBack={() => {
          void navigate(appPath('/'));
        }}
      />
      {perfs.isError ? (
        <ErrorNotice
          message="Impossible de retrouver les séances. Vérifie ta connexion puis réessaie."
          onRetry={() => void perfs.refetch()}
        />
      ) : latest === undefined ? (
        <div aria-busy="true">
          <span className="visually-hidden">Chargement du compte rendu…</span>
          <Skeleton height={160} />
        </div>
      ) : (
        <EmptyState icon="list" title="Aucune séance terminée" message="Aucune séance enregistrée pour le moment." />
      )}
    </div>
  );
}

/** Dernier compte rendu gardé sur l'appareil (vide tant qu'aucune séance n'est terminée). */
function LastReport() {
  const navigate = useNavigate();
  const [report] = useState(loadLastReport);
  if (!report) {
    return (
      <div className={styles.screen}>
        <PageHeader
          title="Compte rendu"
          onBack={() => {
            void navigate('/');
          }}
        />
        <EmptyState
          icon="list"
          title="Aucune séance terminée"
          message="Termine une séance pour voir son compte rendu et l’envoyer à ton coach."
          action={
            <Link to="/" className={buttonClasses('accent')}>
              Retour à l&apos;accueil
            </Link>
          }
        />
      </div>
    );
  }
  return <ReportView initial={report} />;
}
