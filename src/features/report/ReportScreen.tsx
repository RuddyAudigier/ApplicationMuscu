import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  useAppPath, useExercises, useJournal, useMarkSeen, usePerformances, useSeenSessions, useUpdatePerformances, useViewer,
} from '@/data/queries';
import { doneSessions, sessionKey, sessionsToReview } from '@/domain/coach';
import { todayIso } from '@/domain/dates';
import { plural } from '@/domain/text';
import { ENERGY_MAX } from '@/domain/journal';
import { formatDecimal } from '@/domain/numbers';
import { reportFromHistory, reportSeriesRows, sessionsOn, withRefreshedSeries, type Report } from '@/domain/report';
import type { Performance } from '@/domain/model';
import { resolveVariant } from '@/domain/workout';
import { coachNotesPath } from '@/features/exercises';
import { buildPdf, preloadPdf } from '@/platform/pdf';
import { shareFile } from '@/platform/share';
import { renderRecapImage } from '@/platform/shareImage';
import {
  Badge,
  Button,
  buttonClasses,
  EmptyState,
  ErrorNotice,
  Field,
  NoteLines,
  PageHeader,
  Pill,
  Skeleton,
  SectionTitle,
  StatTile,
  useToast,
} from '@/ui';
import {
  EnergyMeter,
  JOURNAL_NOT_SYNCED_MESSAGE,
  loadLastReport,
  pushReport,
  saveLastReport,
  variantsOf,
  useJournalSync,
  usePendingReportSync,
} from '@/features/workout';
import { SeriesEditor, type SerieFix } from './SeriesEditor';
import styles from './ReportScreen.module.css';
import {
  PR_KIND_LABEL,
  PR_KIND_LONG,
  formatDuration,
  formatPerf,
  formatWarmupSets,
  recapFileName,
  recapImageModel,
  reportFileName,
  reportPdfModel,
  shortDate,
  summaryLine,
  warmupLabel,
  type ReportSerie,
} from './format';

/** Ligne d'une série du compte rendu : perf, variante, RPE et badge PR. */
function SerieRow({ s }: { s: ReportSerie }) {
  const kind = s.isPr && s.prKind ? s.prKind : null;
  return (
    <li className={styles.serie}>
      <span className={styles.n}>S{s.n}</span>
      <span className={styles.perfCol}>
        <span className={styles.perf}>{formatPerf(s)}</span>
        <span className={styles.variant}>{s.variant}</span>
      </span>
      <span className={styles.rpe}>RPE {formatDecimal(s.rpe)}</span>
      <span className={styles.prCol}>
        {s.isPr && kind === 'donnees' && <Badge tone="pr">Prise de données</Badge>}
        {s.isPr && kind !== 'donnees' && (
          <>
            <Badge tone="pr">
              <span aria-hidden="true">PR</span>
              <span className="visually-hidden">
                {kind ? `Record personnel : ${PR_KIND_LONG[kind]}` : 'Record personnel'}
              </span>
            </Badge>
            {kind && (
              <span className={styles.prKind} aria-hidden="true">
                {PR_KIND_LABEL[kind]}
              </span>
            )}
          </>
        )}
        {!s.isPr && s.status === 'equaled' && <span className={styles.equaled}>égalé</span>}
      </span>
    </li>
  );
}

type Sending = 'image' | 'pdf' | null;

/** Texte saisi par l'athlète, en lecture seule (espace coach) ; rien s'il est vide. */
function ReadOnlyText({ label, text }: { label: string; text: string }) {
  if (text.trim() === '') return null;
  return (
    <div className={styles.readOnly}>
      <span className={styles.setupLabel}>{label}</span>
      <NoteLines text={text} />
    </div>
  );
}

/**
 * `past` : compte rendu d'une séance passée (ouvert depuis le calendrier) ; les modifications vont au
 * journal seulement, le « dernier compte rendu » de l'accueil n'est pas touché.
 * Espace coach : lecture seule (ni saisie, ni correction, ni journal), partage possible.
 */
function ReportView({ initial, past = false, switcher = null, review = null }: {
  initial: Report;
  past?: boolean;
  switcher?: ReactNode;
  /** Espace coach : action « vue, suivante » en tête des actions. */
  review?: ReactNode;
}) {
  const location = useLocation();
  const toast = useToast();
  const navigate = useNavigate();
  const viewer = useViewer();
  const appPath = useAppPath();
  const readOnly = viewer !== null;
  const syncJournal = useJournalSync();
  // Séance terminée hors ligne : le compte rendu rejoint le journal dès qu'il est lisible (pas chez le coach).
  usePendingReportSync(!readOnly);
  const [report, setReport] = useState(initial);
  const [mood, setMood] = useState(initial.mood);
  /** Remarques de séance en cours de saisie, une par exercice. */
  const [notes, setNotes] = useState(() => initial.exercises.map((e) => e.note));

  /** Garde le compte rendu local, puis le journal (même id) ; un échec du journal ne perd rien. */
  const edit = (patch: Partial<Pick<Report, 'mood' | 'exercises' | 'prCount' | 'seriesCount'>>): void => {
    const next: Report = { ...report, ...patch, logId: report.logId ?? crypto.randomUUID() };
    setReport(next);
    if (!past) saveLastReport(next);
    void pushReport(syncJournal, next).then((ok) => {
      if (!ok) toast.show(JOURNAL_NOT_SYNCED_MESSAGE, 'error');
    });
  };

  /** Applique les textes saisis (état général, remarques) au compte rendu. */
  const withDrafts = (r: Report, m: string, n: string[]): Report => ({
    ...r,
    mood: m,
    exercises: r.exercises.map((e, i) => ({ ...e, note: (n[i] ?? e.note).trim() })),
  });
  const dirty = (r: Report, m: string, n: string[]): boolean =>
    m !== r.mood || r.exercises.some((e, i) => (n[i] ?? e.note).trim() !== e.note);

  const flushText = (): void => {
    if (!dirty(report, mood, notes)) return;
    const next = withDrafts(report, mood, notes);
    edit({ mood: next.mood, exercises: next.exercises });
  };
  // Quitter l'écran sans quitter le champ : le texte est quand même gardé (compte rendu local).
  const pending = useRef({ mood, notes, report, syncJournal, past, readOnly });
  useEffect(() => {
    pending.current = { mood, notes, report, syncJournal, past, readOnly };
  }, [mood, notes, report, syncJournal, past, readOnly]);
  useEffect(
    () => () => {
      const { mood: m, notes: n, report: r, syncJournal: sync, past: old, readOnly: locked } = pending.current;
      if (locked || !dirty(r, m, n)) return;
      const next: Report = { ...withDrafts(r, m, n), logId: r.logId ?? crypto.randomUUID() };
      if (!old) saveLastReport(next);
      void pushReport(sync, next);
    },
    [],
  );

  const [sending, setSending] = useState<Sending>(null);

  // Correction des séries : lignes de performances de l'exercice, puis reclassement (PR) à l'enregistrement.
  const perfsQuery = usePerformances();
  const exercisesQuery = useExercises();
  const journalQuery = useJournal();
  const updatePerformances = useUpdatePerformances();
  const [editing, setEditing] = useState<{ ex: number; rows: Performance[] } | null>(null);

  const startEdit = (ex: number): void => {
    const rows = perfsQuery.data ? reportSeriesRows(report, ex, perfsQuery.data) : null;
    if (!rows) {
      toast.show('Séries introuvables : la séance n’est peut-être pas encore enregistrée. Réessaie dans un instant.', 'error');
      if (perfsQuery.isError || perfsQuery.data) void perfsQuery.refetch();
      return;
    }
    setEditing({ ex, rows });
  };

  const saveSeries = async (fixes: SerieFix[]): Promise<void> => {
    if (!editing) return;
    const exercise = exercisesQuery.data?.find((e) => e.id === report.exercises[editing.ex]?.exerciseId);
    const patches = editing.rows.flatMap((row, k) => {
      const fix = fixes[k];
      if (!fix) return [];
      const patch = { reps: fix.reps, weight: fix.weight, rpe: fix.rpe, ...resolveVariant(exercise, fix.variantKey) };
      const same = patch.reps === row.reps && patch.weight === (row.weight ?? 0) && patch.rpe === row.rpe
        && patch.variantId === row.variantId && patch.variantName === row.variantName;
      return same ? [] : [{ id: row.id, patch }];
    });
    if (patches.length === 0) {
      setEditing(null);
      return;
    }
    try {
      const fresh = await updatePerformances.mutateAsync(patches);
      const next = withRefreshedSeries(withDrafts(report, mood, notes), fresh, exercisesQuery.data ?? [], journalQuery.data?.logs ?? []);
      edit({ exercises: next.exercises, prCount: next.prCount, seriesCount: next.seriesCount });
      setEditing(null);
      toast.show('Séries corrigées.', 'success');
    } catch {
      toast.show('Impossible d’enregistrer les séries. Vérifie ta connexion puis réessaie.', 'error');
    }
  };

  // Charge jsPDF dès l'affichage : au clic, le partage reste dans la fenêtre d'activation.
  useEffect(() => {
    preloadPdf().catch(() => undefined);
  }, []);

  const share = async (kind: 'image' | 'pdf'): Promise<void> => {
    setSending(kind);
    // Les textes en cours de saisie partent aussi.
    const current = withDrafts(report, mood, notes);
    try {
      let file: File;
      const name = kind === 'image' ? recapFileName(current) : reportFileName(current);
      try {
        file = kind === 'image'
          ? new File([await renderRecapImage(recapImageModel(current))], name, { type: 'image/png' })
          : new File([await buildPdf(reportPdfModel(current))], name, { type: 'application/pdf' });
      } catch {
        toast.show(
          kind === 'image' ? 'Impossible de générer l’image. Réessaie dans un instant.' : 'Impossible de générer le PDF. Réessaie dans un instant.',
          'error',
        );
        return;
      }
      try {
        const result = await shareFile(file, {
          title: `${kind === 'image' ? 'Récap' : 'Compte rendu'} · ${current.title}`,
          text: `Compte rendu de la séance ${current.title} (${shortDate(current.date)}) : ${summaryLine(current)}.`,
          dialogTitle: readOnly ? 'Partager le compte rendu' : 'Envoyer au coach',
        });
        if (result === 'shared') toast.show(kind === 'image' ? 'Récap partagé.' : 'Compte rendu partagé.', 'success');
        else if (result === 'downloaded') toast.show(`${kind === 'image' ? 'Image' : 'PDF'} téléchargé : ${name}`, 'success');
      } catch {
        toast.show(
          `Le partage ${kind === 'image' ? 'de l’image' : 'du PDF'} a échoué : il n’a pas été envoyé. Réessaie dans un instant.`,
          'error',
        );
      }
    } finally {
      setSending(null);
    }
  };

  return (
    <div className={styles.screen}>
      <PageHeader
        title={past || readOnly ? 'Compte rendu' : 'Séance terminée'}
        onBack={() => {
          // Coach : retour à l'écran d'où il vient (onglet Coach ou fiche de l'athlète).
          if (readOnly && location.key !== 'default') void navigate(-1);
          else void navigate(appPath('/'));
        }}
      />
      {switcher}
      <p className={styles.meta}>
          {report.cycle ? (
            <span className={styles.cycle}>
              <span className="visually-hidden">Cycle </span>
              {report.cycle}
            </span>
          ) : (
            <span>Hors cycle ·</span>
          )}{' '}
          {report.title} · {shortDate(report.date)} · {formatDuration(report.durationMin)}
      </p>

      <div className={styles.stats}>
        <StatTile size="sm" tone="accent" value={report.prCount} label="PR" />
        <StatTile size="sm" value={report.seriesCount} label={report.seriesCount > 1 ? 'séries' : 'série'} />
        <StatTile size="sm" value={report.exerciseCount} label={report.exerciseCount > 1 ? 'exercices' : 'exercice'} />
      </div>

      {readOnly ? (
        mood.trim() !== '' && (
          <section className={styles.state} aria-label="État général">
            <ReadOnlyText label="État général" text={mood} />
          </section>
        )
      ) : (
        <section className={styles.state} aria-label="État général">
          <Field
            as="textarea"
            label="État général"
            rows={3}
            value={mood}
            onChange={(e) => {
              setMood(e.target.value);
            }}
            onBlur={flushText}
          />
        </section>
      )}

      {report.warmup.length > 0 && (
        <section className={styles.warmup} aria-label="Échauffement">
          <SectionTitle level="eyebrow">Échauffement</SectionTitle>
          <ul className={styles.warmupList}>
            {report.warmup.map((w, i) => (
              <li key={i}>{warmupLabel(w)}</li>
            ))}
          </ul>
        </section>
      )}

      {report.exercises.length === 0 ? (
        <p className={styles.none}>Aucune série validée pendant cette séance.</p>
      ) : (
        <ul className={styles.list} aria-label="Exercices de la séance">
          {report.exercises.map((ex, i) => (
            <li key={`${ex.name}-${String(i)}`} className={styles.exercise}>
              <div className={styles.exHead}>
                <h2 className={styles.exName}>
                  {ex.name}
                  {ex.variant !== '' && <span className={styles.exVariant}> · {ex.variant}</span>}
                </h2>
                <span className={styles.exCount}>{ex.seriesLabel}</span>
              </div>
              {readOnly ? (
                ex.energy !== null && (
                  <p className={styles.setup}>
                    Énergie {ex.energy}/{ENERGY_MAX}
                  </p>
                )
              ) : (
                <EnergyMeter
                  exercise={ex.name}
                  value={ex.energy}
                  onChange={(energy) => {
                    edit({ exercises: report.exercises.map((x, k) => (k === i ? { ...x, energy } : x)) });
                  }}
                />
              )}
              {ex.setup !== '' && (
                <div className={styles.setup}>
                  <span className={styles.setupLabel}>Réglage</span>
                  <NoteLines text={ex.setup} max={3} label={`réglage — ${ex.name}`} />
                </div>
              )}
              {ex.warmupSets.length > 0 && (
                <ul className={styles.warmupSets} aria-label={`Chauffe — ${ex.name}`}>
                  {ex.warmupSets.map((w, k) => (
                    <li key={k}>
                      <span className={styles.warmupLabel}>Ch.</span> {formatWarmupSets([w])}
                    </li>
                  ))}
                </ul>
              )}
              {editing?.ex === i ? (
                <SeriesEditor
                  name={ex.name}
                  rows={editing.rows}
                  variants={variantsOf(exercisesQuery.data?.find((e) => e.id === ex.exerciseId), ex.exerciseId)}
                  saving={updatePerformances.isPending}
                  onCancel={() => {
                    setEditing(null);
                  }}
                  onSave={(fixes) => void saveSeries(fixes)}
                />
              ) : (
                <>
                  <ul className={styles.series} aria-label={`Séries — ${ex.name}`}>
                    {ex.series.map((s) => (
                      <SerieRow key={s.n} s={s} />
                    ))}
                  </ul>
                  {!readOnly && ex.series.length > 0 && (
                    <Button
                      variant="ghost"
                      className={styles.editSeries}
                      disabled={editing !== null || !perfsQuery.isSuccess || !exercisesQuery.isSuccess}
                      onClick={() => {
                        startEdit(i);
                      }}
                    >
                      Modifier les séries
                    </Button>
                  )}
                </>
              )}
              {readOnly ? (
                <ReadOnlyText label="Ressenti" text={notes[i] ?? ''} />
              ) : (
                <Field
                  as="textarea"
                  label={`Ressenti — ${ex.name}`}
                  rows={2}
                  value={notes[i] ?? ''}
                  placeholder="Ex. tension dans le biceps gauche"
                  onChange={(e) => {
                    const value = e.target.value;
                    setNotes((n) => n.map((x, k) => (k === i ? value : x)));
                  }}
                  onBlur={flushText}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {readOnly ? (
        <div className={styles.actions}>
          {review}
          <div className={styles.shareRow}>
            <Button
              variant="secondary"
              icon="share"
              loading={sending === 'image'}
              disabled={sending !== null}
              onClick={() => void share('image')}
            >
              Image
            </Button>
            <Button
              variant="secondary"
              icon="share"
              loading={sending === 'pdf'}
              disabled={sending !== null}
              onClick={() => void share('pdf')}
            >
              PDF
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.actions}>
          <Button
            variant="accent"
            size="lg"
            fullWidth
            icon="share"
            loading={sending === 'image'}
            disabled={sending !== null}
            onClick={() => void share('image')}
          >
            Envoyer le récap au coach (image)
          </Button>
          <Button
            variant="secondary"
            fullWidth
            loading={sending === 'pdf'}
            disabled={sending !== null}
            onClick={() => void share('pdf')}
          >
            Envoyer le PDF
          </Button>
          <Link
            to={coachNotesPath(report.exercises.map((e) => e.exerciseId), report.title)}
            className={buttonClasses('secondary', 'md', true)}
          >
            Saisir les remarques du coach
          </Link>
          <Link to={appPath('/')} className={buttonClasses('ghost')}>
            Retour à l&apos;accueil
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Coach : marque la séance vue et enchaîne sur la suivante à commenter (la plus ancienne), sans
 * repasser par la liste. La dernière vue, retour à l'écran précédent.
 */
function CoachReviewAction({ date, sessionName }: { date: string; sessionName: string }) {
  const viewer = useViewer();
  const athleteId = viewer?.athleteId ?? '';
  const perfs = usePerformances();
  const seen = useSeenSessions(athleteId);
  const mark = useMarkSeen(athleteId);
  const navigate = useNavigate();
  const location = useLocation();
  const appPath = useAppPath();
  const toast = useToast();
  if (!viewer || !perfs.data || !seen.data) return null;
  const key = sessionKey(date, sessionName);
  const queue = sessionsToReview(perfs.data, seen.data, todayIso());
  const next = queue.find((s) => s.key !== key);
  const isSeen = seen.data.has(key);
  const open = (target: typeof next): void => {
    if (target) {
      void navigate(appPath(`/report?date=${target.date}&seance=${encodeURIComponent(target.sessionName)}`), { replace: true });
      return;
    }
    toast.show(`Tout est vu pour ${viewer.athleteName}.`, 'success');
    if (location.key !== 'default') void navigate(-1);
    else void navigate(appPath('/'));
  };
  if (isSeen && !next) return <p className={styles.reviewHint}>Séance vue · tout est vu pour {viewer.athleteName}</p>;
  const left = queue.filter((s) => s.key !== key).length;
  return (
    <>
      <Button
        variant="accent"
        size="lg"
        fullWidth
        icon={isSeen ? 'arrow' : 'check'}
        loading={mark.isPending}
        onClick={() => {
          if (isSeen) {
            open(next);
            return;
          }
          mark.mutate([key], {
            onSuccess: () => { open(next); },
            onError: () => { toast.show('Non enregistré : vérifie ta connexion.', 'error'); },
          });
        }}
      >
        {isSeen ? 'Séance suivante' : next ? 'Vue · séance suivante' : 'Marquer vue'}
      </Button>
      {left > 0 && <p className={styles.reviewHint}>Encore {plural(left, 'séance', 'séances')} à commenter</p>}
    </>
  );
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Compte rendu d'une séance passée : `/report?date=AAAA-MM-JJ` (+ `seance` si plusieurs ce jour-là). */
function PastReport({ date }: { date: string }) {
  const navigate = useNavigate();
  const viewer = useViewer();
  const appPath = useAppPath();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const perfs = usePerformances();
  const exercises = useExercises();
  const journal = useJournal();
  const logs = journal.data?.logs;
  const sessions = useMemo(
    () => (perfs.data && journal.isSuccess ? sessionsOn(date, perfs.data, logs ?? []) : []),
    [date, perfs.data, journal.isSuccess, logs],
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
  const ready = perfs.isSuccess && exercises.isSuccess && journal.isSuccess;
  const back = (): void => {
    if (location.key === 'default') void navigate(appPath('/'));
    else void navigate(-1);
  };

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
        review={viewer ? <CoachReviewAction date={date} sessionName={session.sessionName} /> : null}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <PageHeader title="Compte rendu" onBack={back} />
      {failed.length > 0 ? (
        <ErrorNotice
          message="Impossible de retrouver cette séance. Vérifie ta connexion puis réessaie."
          onRetry={() => {
            for (const q of failed) void q.refetch();
          }}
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
  if (date !== null && ISO.test(date)) return <PastReport date={date} />;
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
