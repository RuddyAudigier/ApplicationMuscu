import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import type { Exercise, Performance, PerformanceInput, Variant } from '@/domain/model';
import { formatDecimal, formatWeight, stepReps, stepWeight } from '@/domain/numbers';
import { ALL_VARIANTS, coachBlock, logFromWorkout, setSetups, setupFor, upsertLog } from '@/domain/journal';
import { buildReport, type ReportPrKind } from '@/domain/report';
import { sheetPayload } from '@/domain/sheetExport';
import { variantLabel } from '@/domain/variants';
import {
  canValidate,
  supersetNext,
  targetForReps,
  toPerformanceInputs,
  type SerieEntry,
  type WorkoutExercise,
  type WorkoutState,
} from '@/domain/workout';
import { todayIso } from '@/domain/dates';
import { sendToSavedSheet } from '@/platform/googleSheets';
import { useAddPerformances, useExercises, useJournal, usePerformances, useSessions } from '@/data/queries';
import {
  Badge,
  Button,
  cx,
  Field,
  Icon,
  IconButton,
  NoteLines,
  Pill,
  ProgressRing,
  Sheet,
  Skeleton,
  useConfirm,
  useSwipe,
  useToast,
} from '@/ui';
import { AddExerciseSheet } from './AddExerciseSheet';
import { EnergyMeter } from './EnergyMeter';
import { isSameVariant, livePrKinds, prSignature, variantKeyOf, variantsOf } from './livePr';
import { NewVariantSheet } from './NewVariantSheet';
import { RecordsSheet } from './RecordsSheet';
import { SetupSheet } from './SetupSheet';
import { sessionCode } from './sessionCode';
import { loadActiveWorkout, loadLastReport, saveActiveWorkout, saveLastReport } from './storage';
import { JOURNAL_NOT_SYNCED_MESSAGE, useJournalSync } from './useJournalSync';
import { useRecordBurst } from './useRecordBurst';
import { WorkoutProvider, useWorkout } from './WorkoutContext';
import styles from './WorkoutScreen.module.css';

const RPES = [6, 7, 8, 9, 10] as const;
/** Délai de calme après la saisie des reps avant de remplir cible et charge depuis les records. */
const REPS_FILL_DELAY_MS = 300;
const NO_PERFS: Performance[] = [];
const NO_EXERCISES: Exercise[] = [];

const QUEUED_MESSAGE =
  'Connexion instable… Ta séance est gardée sur cet appareil et sera envoyée au retour du réseau.';
const SHEETS_ERROR_MESSAGE =
  'Google Sheets non mis à jour (réseau ou adresse du script). Renvoie depuis Records.';
const DATA_ERROR_MESSAGE =
  'Impossible de charger tes exercices ou ton historique : la séance ne peut pas encore être terminée.';
const DATA_NOT_READY_MESSAGE = 'Données pas encore chargées : réessaie dans un instant.';
const ERROR_MESSAGE =
  'Enregistrement impossible. Ta séance est conservée sur cet appareil : réessaie « Terminer ».';

/** Premier exercice qui a encore une série à faire (sinon le dernier). */
function firstPendingIndex(state: WorkoutState): number {
  const i = state.exercises.findIndex((e) => !e.stoppedEarly && e.series.some((s) => !s.validated));
  return i >= 0 ? i : Math.max(0, state.exercises.length - 1);
}

const seriesWord = (n: number): string => `${String(n)} série${n > 1 ? 's' : ''}`;

const SETUP_ERROR_MESSAGE = 'Réglage non enregistré : vérifie ta connexion.';

/** Libellé de la pastille PR d'une série faite. */
const PR_BADGE: Record<ReportPrKind, string> = {
  charge: 'PR',
  reps: 'PR',
  hybride: 'PR',
  donnees: 'Prise de données',
};

/** Route `/workout` : sans séance en cours sauvegardée, retour à l'accueil. */
export function WorkoutScreen() {
  const [initial] = useState(loadActiveWorkout);
  if (!initial) return <Navigate to="/" replace />;
  return (
    <WorkoutProvider initial={initial}>
      <WorkoutView />
    </WorkoutProvider>
  );
}

/** Séance en cours : échauffement, exercice par exercice, saisie et validation des séries, fin de séance. */
function WorkoutView() {
  const { state, dispatch, stopPersisting } = useWorkout();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const confirm = useConfirm();
  const exercisesQuery = useExercises();
  const perfsQuery = usePerformances();
  const addPerformances = useAddPerformances();
  const sessionsQuery = useSessions();
  const [exIdx, setExIdx] = useState(() => firstPendingIndex(state));
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [bonusOpen, setBonusOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [moodOpen, setMoodOpen] = useState(false);
  /** Remarque de séance dépliée (index de l'exercice), repliée en changeant d'exercice. */
  const [noteOpenFor, setNoteOpenFor] = useState<number | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [variantOpen, setVariantOpen] = useState(false);
  const journalQuery = useJournal();
  /** Page « Échauffement » affichée (avant le premier exercice) : au démarrage tant que rien n'est fait. */
  const hasWarmup = state.warmup.length > 0;
  const [onWarmup, setOnWarmup] = useState(
    () => hasWarmup && !state.warmup.every((w) => w.done) && state.exercises.every((e) => e.series.every((x) => !x.validated)),
  );
  const showWarmup = onWarmup && hasWarmup;
  const syncJournal = useJournalSync();

  const exercises = exercisesQuery.data ?? NO_EXERCISES;
  const perfs = perfsQuery.data ?? NO_PERFS;
  // Jamais de compte rendu ni d'envoi à partir de données de repli vides.
  const dataReady = perfsQuery.isSuccess && exercisesQuery.isSuccess;
  const dataError = perfsQuery.isError || exercisesQuery.isError;
  // Recalcul (buildReport) seulement quand les séries validées changent, pas à chaque frappe.
  const signature = prSignature(state);
  const prKinds = useMemo(
    () => (dataReady ? livePrKinds(JSON.parse(signature) as WorkoutState, perfs, exercises) : null),
    [dataReady, signature, perfs, exercises],
  );
  const burst = useRecordBurst(prKinds, state);
  const nextExId = useId();
  const addSerieId = useId();
  const focusAfterLast = useRef(false);
  /** Remplissage depuis le tableau des records, différé tant que les reps bougent (anti-rafale). */
  const fillTimer = useRef<number | null>(null);
  const cancelFill = (): void => {
    if (fillTimer.current !== null) window.clearTimeout(fillTimer.current);
    fillTimer.current = null;
  };
  useEffect(() => cancelFill, []);
  useEffect(() => {
    if (!focusAfterLast.current) return;
    focusAfterLast.current = false;
    // Le formulaire de série vient de disparaître : focus sur la suite logique.
    (document.getElementById(nextExId) ?? document.getElementById(addSerieId))?.focus();
  }, [state, nextExId, addSerieId]);
  const total = state.exercises.length;
  const current = Math.min(exIdx, Math.max(0, total - 1));
  const we = state.exercises[current];
  const plannedSeries = state.exercises.reduce((n, e) => n + e.series.length, 0);
  const doneSeries = state.exercises.reduce(
    (n, e) => n + e.series.filter((x) => x.validated).length,
    0,
  );

  // Glisser entre exercices (borné, sans boucle) ; ignoré dans les champs et les feuilles (useSwipe).
  useSwipe({
    enabled: total > 1 || hasWarmup,
    onSwipeLeft: () => {
      if (showWarmup) {
        setOnWarmup(false);
        setExIdx(0);
      } else setExIdx(Math.min(current + 1, total - 1));
    },
    onSwipeRight: () => {
      // Avant le premier exercice : la page « Échauffement ».
      if (!showWarmup && current === 0 && hasWarmup) setOnWarmup(true);
      else setExIdx(Math.max(current - 1, 0));
    },
  });

  const retryData = (): void => {
    if (perfsQuery.isError) void perfsQuery.refetch();
    if (exercisesQuery.isError) void exercisesQuery.refetch();
  };

  const finish = async (): Promise<void> => {
    if (!dataReady) {
      toast.show(dataError ? DATA_ERROR_MESSAGE : DATA_NOT_READY_MESSAGE, 'error');
      return;
    }
    const inputs = toPerformanceInputs(state, exercises);
    if (inputs.length === 0) {
      const ok = await confirm({
        title: 'Quitter la séance ?',
        message: 'Aucune série validée : rien ne sera enregistré.',
        confirmLabel: 'Quitter',
        danger: true,
      });
      if (!ok) return;
      stopPersisting();
      saveActiveWorkout(null);
      void navigate('/');
      return;
    }
    const left = state.exercises.reduce(
      (n, e) => n + (e.stoppedEarly ? 0 : e.series.filter((s) => !s.validated).length),
      0,
    );
    if (left > 0) {
      const ok = await confirm({
        title: 'Terminer la séance ?',
        message: `${seriesWord(left)} non validée${left > 1 ? 's' : ''} ne ${left > 1 ? 'seront' : 'sera'} pas enregistrée${left > 1 ? 's' : ''}.`,
        confirmLabel: 'Terminer',
      });
      if (!ok) return;
    }
    setFinishing(true);
    const previousReport = loadLastReport();
    try {
      // Historique lu AVANT l'envoi : il ne contient pas encore les séries de cette séance.
      const logId = crypto.randomUUID();
      saveLastReport({ ...buildReport(state, perfs, exercises, new Date(), journalQuery.data?.setups), logId });
      const result = await addPerformances.mutateAsync(inputs);
      stopPersisting();
      saveActiveWorkout(null);
      if (result.queued) toast.show(QUEUED_MESSAGE, 'info');
      else syncSheet(inputs);
      // Après les performances : un échec du journal ne bloque ni l'enregistrement ni le compte rendu.
      if (!(await syncJournal((j) => upsertLog(j, logFromWorkout(state, logId))))) {
        toast.show(JOURNAL_NOT_SYNCED_MESSAGE, 'error');
      }
      void navigate('/report');
    } catch (e) {
      console.error('[workout] Enregistrement de la séance impossible :', e);
      // Rien n'est effacé : la séance reste en mémoire et en localStorage ; pas de compte rendu
      // d'une séance non enregistrée.
      saveLastReport(previousReport);
      toast.show(ERROR_MESSAGE, 'error');
      setFinishing(false);
    }
  };

  /**
   * Fin de séance enregistrée : met à jour le Google Sheet en arrière-plan, si une adresse est
   * enregistrée. Historique d'avant la séance + ses séries ; un échec ne bloque rien.
   */
  const syncSheet = (inputs: PerformanceInput[]): void => {
    const now = new Date().toISOString();
    const fresh = inputs.map((p, i): Performance => ({ ...p, id: `seance-${String(i)}`, createdAt: now }));
    sendToSavedSheet(() => sheetPayload(exercises, [...perfs, ...fresh]))?.then(
      () => {
        toast.show('Google Sheets mis à jour.', 'success');
      },
      (e: unknown) => {
        console.error('[workout] Envoi Google Sheets impossible :', e);
        toast.show(SHEETS_ERROR_MESSAGE, 'error');
      },
    );
  };

  const abandon = async (): Promise<void> => {
    setOptionsOpen(false);
    const ok = await confirm({
      title: 'Abandonner la séance ?',
      message: 'Les séries saisies ne seront pas enregistrées. Ton historique ne change pas.',
      confirmLabel: 'Abandonner',
      danger: true,
    });
    if (!ok) return;
    stopPersisting();
    saveActiveWorkout(null);
    void navigate('/');
  };

  const removeExercise = async (): Promise<void> => {
    setOptionsOpen(false);
    if (!we) return;
    const done = we.series.filter((s) => s.validated).length;
    const ok = await confirm({
      title: 'Retirer l’exercice ?',
      message:
        done > 0
          ? `« ${we.name} » sort de cette séance : ${seriesWord(done)} validée${done > 1 ? 's' : ''} ne ${done > 1 ? 'seront' : 'sera'} pas enregistrée${done > 1 ? 's' : ''}.`
          : `« ${we.name} » sort de cette séance. Ton programme ne change pas.`,
      confirmLabel: 'Retirer',
      danger: true,
    });
    if (!ok) return;
    dispatch({ type: 'removeExercise', ex: current });
    setExIdx(Math.max(0, Math.min(current, total - 2)));
  };

  const today = todayIso();
  const code = sessionsQuery.data
    ? sessionCode(sessionsQuery.data, state.sessionId, state.cycle)
    : null;
  const header = (
    <header className={styles.header}>
      <div className={styles.headerRow}>
        <IconButton
          icon="back"
          label="Retour"
          variant="surface"
          onClick={() => {
            // Retour à l'écran d'origine ; entrée directe (lien, rechargement) : accueil.
            void (location.key === 'default' ? navigate('/') : navigate(-1));
          }}
        />
        {/* Une seule ligne : anneau, puis nom de séance et « Exercice N sur M » empilés. */}
        {total > 0 && plannedSeries > 0 && (
          <ProgressRing
            className={styles.headRing}
            label={`Séries faites : ${String(doneSeries)} sur ${String(plannedSeries)}`}
            value={doneSeries}
            max={plannedSeries}
          />
        )}
        <span className={styles.headText}>
          <span className={styles.session}>
            {code ? `${code} : ${state.sessionName}` : state.sessionName}
          </span>
          {total > 0 && (
            <span className={styles.step}>
              {showWarmup ? 'Échauffement' : `Exercice ${String(current + 1)} sur ${String(total)}`}
            </span>
          )}
        </span>
        <IconButton
          icon="more"
          label="Options de la séance"
          onClick={() => {
            setOptionsOpen(true);
          }}
        />
        <Button
          className={styles.finish}
          variant="secondary"
          loading={finishing}
          disabled={!dataReady}
          onClick={() => {
            void finish();
          }}
        >
          Terminer
        </Button>
      </div>
    </header>
  );

  const moodFirstLine =
    state.mood
      .split('\n')
      .find((l) => l.trim() !== '')
      ?.trim() ?? '';
  const moodSection = (
    <section className={styles.mood}>
      <button
        type="button"
        className={styles.moodToggle}
        aria-expanded={moodOpen}
        onClick={() => {
          setMoodOpen((o) => !o);
        }}
      >
        <span className={styles.moodLabel}>
          {moodFirstLine === '' ? 'Ajouter ton état général' : moodFirstLine}
        </span>
        <Icon name="chevron" size={16} className={cx(styles.chev, moodOpen && styles.chevOpen)} />
      </button>
      {moodOpen && (
        <Field
          as="textarea"
          label="État général"
          rows={3}
          value={state.mood}
          onChange={(e) => {
            dispatch({ type: 'setMood', mood: e.target.value });
          }}
        />
      )}
    </section>
  );

  const warmupDone = state.warmup.filter((w) => w.done).length;
  /** Liste à cocher de l'échauffement, groupée par bloc. */
  const warmupList = (
    <ul className={styles.warmupList} aria-label="Exercices d’échauffement">
      {state.warmup.map((w, i) => (
        <li key={i}>
          {w.block !== '' && w.block !== state.warmup[i - 1]?.block && (
            <span className={styles.warmupBlock}>{w.block}</span>
          )}
          <label className={cx(styles.warmupItem, w.done && styles.warmupItemDone)}>
            <input
              type="checkbox"
              checked={w.done}
              onChange={() => {
                dispatch({ type: 'toggleWarmup', index: i });
              }}
            />
            <span className={styles.warmupText}>
              <span className={styles.warmupName}>{w.name}</span>
              {w.detail !== '' && <span className={styles.muted}>{w.detail}</span>}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );

  const optionsSheet = (
    <Sheet
      open={optionsOpen}
      onClose={() => {
        setOptionsOpen(false);
      }}
      title="Options de la séance"
    >
      <div className={styles.options}>
        <Field
          type="date"
          label="Date de la séance"
          hint="Pour saisir une séance faite un autre jour."
          value={state.date}
          max={today}
          onChange={(e) => {
            const date = e.target.value;
            // Jamais dans le futur ; un champ vidé garde la date actuelle.
            if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today)
              dispatch({ type: 'setDate', date });
          }}
        />
        {we && (
          <Button
            variant="secondary"
            icon="trash"
            fullWidth
            onClick={() => {
              void removeExercise();
            }}
          >
            {`Retirer ${we.name}`}
          </Button>
        )}
        <Button
          variant="danger"
          fullWidth
          onClick={() => {
            void abandon();
          }}
        >
          Abandonner la séance
        </Button>
      </div>
    </Sheet>
  );
  const dataBanner = dataError && (
    <div role="alert" className={styles.dataError}>
      <p>{DATA_ERROR_MESSAGE}</p>
      <Button variant="secondary" onClick={retryData}>
        Réessayer
      </Button>
    </div>
  );

  const bonusSheet = (
    <AddExerciseSheet
      open={bonusOpen}
      onClose={() => {
        setBonusOpen(false);
      }}
      exercises={exercises}
      onPick={(exercise) => {
        dispatch({ type: 'addExercise', exercise });
        setExIdx(total);
        setBonusOpen(false);
      }}
    />
  );

  if (showWarmup) {
    const first = state.exercises[0];
    return (
      <div className={styles.screen}>
        {header}
        {dataBanner}
        <h1 className={styles.title}>Échauffement</h1>
        <p className={styles.warmupCount}>
          {warmupDone === state.warmup.length
            ? `Fait · ${String(state.warmup.length)} exercice${state.warmup.length > 1 ? 's' : ''}`
            : `${String(warmupDone)} sur ${String(state.warmup.length)} fait${warmupDone > 1 ? 's' : ''}`}
        </p>
        <section className={styles.warmupCard}>{warmupList}</section>
        {first && (
          <Button
            variant={warmupDone === state.warmup.length ? 'accent' : 'secondary'}
            size="lg"
            fullWidth
            onClick={() => {
              setOnWarmup(false);
              setExIdx(0);
            }}
          >
            {`Commencer : ${first.name} ›`}
          </Button>
        )}
        {moodSection}
        {bonusSheet}
        {optionsSheet}
      </div>
    );
  }

  if (!we) {
    return (
      <div className={styles.screen}>
        {header}
        {dataBanner}
        <p className={styles.muted}>Aucun exercice dans cette séance.</p>
        <Button
          variant="secondary"
          icon="plus"
          onClick={() => {
            setBonusOpen(true);
          }}
        >
          Ajouter un exercice
        </Button>
        {bonusSheet}
        {optionsSheet}
      </div>
    );
  }

  const exercise = exercisesQuery.isSuccess
    ? exercises.find((e) => e.id === we.exerciseId)
    : undefined;
  // Jamais de variantes devinées (chargement, erreur, exercice inconnu) : seulement celles de l'exercice.
  const variants = exercise ? variantsOf(exercise, we.exerciseId) : [];
  const prs = prKinds?.[current] ?? [];
  const serieIdx = we.series.findIndex((s) => !s.validated);
  const serie = serieIdx >= 0 ? we.series[serieIdx] : undefined;
  const doneCount = we.series.filter((s) => s.validated).length;
  const lastSerie = we.series[we.series.length - 1];
  const activeKey =
    serie?.variantKey ?? lastSerie?.variantKey ?? (variants[0] ? variantKeyOf(variants[0]) : '');
  const activeVariant = variants.find((v) => isSameVariant(v, activeKey));
  const activeVariantName = variantLabel(activeVariant?.name ?? activeKey);
  const setupKey = activeVariant ? variantKeyOf(activeVariant) : activeKey;
  // Coach et réglage : le texte commun à toutes les variantes, puis celui de la variante en cours.
  const manyVariants = variants.length > 1;
  const coachGeneral = exercise?.coachNotes ?? '';
  const coachOwn = setupFor(journalQuery.data?.coachNotes, we.exerciseId, setupKey);
  const setupGeneral = setupFor(journalQuery.data?.setups, we.exerciseId, ALL_VARIANTS);
  const setupOwn = setupFor(journalQuery.data?.setups, we.exerciseId, setupKey);
  const coachNotes = coachBlock(coachGeneral, coachOwn);
  const setup = coachBlock(setupGeneral, setupOwn);
  /** Lignes d'une carte : avec plusieurs variantes, celles de la variante en cours portent son nom. */
  const noteText = (general: string, own: string) =>
    manyVariants ? { text: general, tagged: { tag: activeVariantName, text: own } } : { text: coachBlock(general, own) };
  /** Une seule variante : un seul champ, tout devient commun (`own` vide l'ancien réglage de la variante). */
  const saveSetup = (general: string, own: string): void => {
    setSetupOpen(false);
    const exerciseId = we.exerciseId;
    void syncJournal((j) => setSetups(j, exerciseId, general, setupKey, own)).then((ok) => {
      if (!ok) toast.show(SETUP_ERROR_MESSAGE, 'error');
    });
  };
  const noteOpen = noteOpenFor === current || we.note.trim() !== '';

  /** Change la variante de la série en cours ; la cible est recalculée pour les reps saisies. */
  const switchVariant = (v: Variant): void => {
    if (!serie || isSameVariant(v, serie.variantKey)) return;
    dispatch({
      type: 'setField',
      ex: current,
      serie: serieIdx,
      field: 'variantKey',
      value: variantKeyOf(v),
    });
    dispatch({
      type: 'retarget',
      ex: current,
      serie: serieIdx,
      target: targetForReps(perfs, we.exerciseId, v, serie.reps),
    });
  };

  const stopExercise = async (): Promise<void> => {
    if (serie && (serie.reps.trim() !== '' || serie.kg.trim() !== '')) {
      const ok = await confirm({
        title: 'Arrêter l’exercice ?',
        message: `La série ${String(serieIdx + 1)} est saisie mais pas validée : elle ne sera pas enregistrée.`,
        confirmLabel: 'Arrêter',
      });
      if (!ok) return;
    }
    const partner = supersetNext(state, current);
    dispatch({ type: 'stopExercise', ex: current });
    // Superset : le partenaire continue seul.
    if (partner !== null) setExIdx(partner);
    else if (current < total - 1) setExIdx(current + 1);
  };
  const name = exercise?.name ?? we.name;
  const supersetIdx = we.superset === null ? -1 : state.exercises.findIndex((e, k) => k !== current && e.exerciseId === we.superset);

  return (
    <div className={styles.screen}>
      {header}
      {dataBanner}

      <h1 className={styles.title}>{name}</h1>
      {we.plannedSeries > 0 && (
        <p className={styles.planned}>
          Prévu : <strong>{seriesLabel(we.plannedSeries)}</strong>
          {we.series.length !== we.plannedSeries && ` · ${seriesLabel(we.series.length)} aujourd’hui`}
        </p>
      )}
      {supersetIdx >= 0 && (
        <button
          type="button"
          className={styles.superset}
          onClick={() => {
            setExIdx(supersetIdx);
          }}
        >
          <span className={styles.supersetTag}>Superset</span>
          <span>avec {state.exercises[supersetIdx]?.name}</span>
          <Icon name="chevron" size={16} />
        </button>
      )}


      {/* Coach + réglage dans une seule carte compacte : une ligne = une puce, liste repliée au-delà de 3. */}
      {(coachNotes !== '' || exercise) && (
        <div className={styles.notes}>
          {coachNotes !== '' && (
            <div className={styles.notesRow}>
              <span className={cx(styles.notesTag, styles.notesTagCoach)}>Coach</span>
              <NoteLines
                key={`${String(current)}-${setupKey}`}
                {...noteText(coachGeneral, coachOwn)}
                max={3}
                label="remarques du coach"
                className={styles.notesText}
              />
            </div>
          )}
          {exercise && (
            <div className={styles.notesRow}>
              <span className={styles.notesTag}>Réglage</span>
              {setup === '' ? (
                <span className={cx(styles.notesText, styles.notesEmpty)}>aucun</span>
              ) : (
                <NoteLines
                  key={`${String(current)}-${setupKey}`}
                  {...noteText(setupGeneral, setupOwn)}
                  max={3}
                  label="réglage"
                  className={styles.notesText}
                />
              )}
              <button
                type="button"
                className={styles.notesEdit}
                disabled={!journalQuery.isSuccess}
                aria-label={`${setup === '' ? 'Ajouter' : 'Modifier'} le réglage — ${activeVariantName}`}
                onClick={() => {
                  setSetupOpen(true);
                }}
              >
                <Icon name={setup === '' ? 'plus' : 'edit'} size={16} />
              </button>
            </div>
          )}
        </div>
      )}

      {exercise ? (
        <>
          <div className={styles.variantRow}>
          <div role="radiogroup" aria-label="Variante" className={styles.pills}>
            {variants.map((v) => (
              <Pill
                key={variantKeyOf(v)}
                selected={isSameVariant(v, activeKey)}
                disabled={!serie}
                onSelect={() => {
                  switchVariant(v);
                }}
              >
                {variantLabel(v.name)}
              </Pill>
            ))}
          </div>
            {serie && (
              <button
                type="button"
                className={styles.addVariant}
                onClick={() => {
                  setVariantOpen(true);
                }}
              >
                <Icon name="plus" size={16} />
                Variante
              </button>
            )}
          </div>
          {variantOpen && (
            <NewVariantSheet
              exercise={exercise}
              onClose={() => {
                setVariantOpen(false);
              }}
              onCreated={(v) => {
                if (!serie) return;
                // Nouvelle variante choisie pour la série en cours (cible : aucune, records vides).
                dispatch({ type: 'setField', ex: current, serie: serieIdx, field: 'variantKey', value: variantKeyOf(v) });
                dispatch({ type: 'retarget', ex: current, serie: serieIdx, target: null });
                toast.show(`Variante « ${variantLabel(v.name)} » créée.`, 'success');
              }}
            />
          )}
        </>
      ) : exercisesQuery.isPending ? (
        <div className={styles.pills} aria-busy="true">
          <span className="visually-hidden">Chargement des variantes…</span>
          <Skeleton width={96} height={44} />
          <Skeleton width={72} height={44} />
        </div>
      ) : (
        exercisesQuery.isSuccess && (
          <p className={cx(styles.muted, styles.pills)}>
            Exercice introuvable dans ta bibliothèque : variantes et records indisponibles.
          </p>
        )
      )}

      <EnergyMeter
        exercise={name}
        spaced
        compact
        value={we.energy}
        onChange={(energy) => {
          dispatch({ type: 'setEnergy', ex: current, energy });
        }}
      />

      {/* Ressenti et chauffe côte à côte : une seule rangée au lieu de deux. */}
      <div className={styles.extras}>
        {!noteOpen && (
          <button
            type="button"
            className={styles.extraBtn}
            aria-expanded={false}
            aria-label="Ajouter un ressenti sur cet exercice"
            onClick={() => {
              setNoteOpenFor(current);
            }}
          >
            <Icon name="plus" size={16} />
            Ressenti
          </button>
        )}
        <button
          type="button"
          className={styles.extraBtn}
          aria-label="Ajouter une série de chauffe"
          onClick={() => {
            dispatch({ type: 'addWarmupSet', ex: current });
          }}
        >
          <Icon name="plus" size={16} />
          Série de chauffe
        </button>
      </div>

      {noteOpen && (
        <section className={styles.mood}>
          <Field
            as="textarea"
            label="Ressenti sur cet exercice"
            hint="Propre à cette séance (ex. tension dans le biceps)."
            rows={2}
            value={we.note}
            onChange={(e) => {
              dispatch({ type: 'setNote', ex: current, note: e.target.value });
            }}
          />
        </section>
      )}

      <WarmupSets
        we={we}
        onChange={(index, field, value) => {
          dispatch({ type: 'setWarmupSet', ex: current, index, field, value });
        }}
        onRemove={(index) => {
          dispatch({ type: 'removeWarmupSet', ex: current, index });
        }}
      />

      <DoneSeries
        we={we}
        prs={prs}
        burstSerie={burst?.ex === current ? burst.serie : null}
        variants={variants}
        onEdit={(i) => {
          dispatch({ type: 'unlock', ex: current, serie: i });
        }}
      />

      {serie ? (
        <SerieForm
          serie={serie}
          n={serieIdx + 1}
          recordsAvailable={exercise !== undefined}
          onOpenRecords={() => {
            setRecordsOpen(true);
          }}
          onRemove={
            we.series.length > 1
              ? () => {
                  dispatch({ type: 'removeSerie', ex: current, serie: serieIdx });
                }
              : null
          }
          onChange={(field, value) => {
            dispatch({ type: 'setField', ex: current, serie: serieIdx, field, value });
            if (field !== 'reps') return;
            // Reps saisies = ligne du tableau des records : cible du record, charge vide = record + 0,5 kg
            // (charge déjà saisie jamais touchée), appliquées après 300 ms de calme.
            const variant = variants.find((v) => isSameVariant(v, serie.variantKey));
            const target = variant ? targetForReps(perfs, we.exerciseId, variant, value) : null;
            const { variantKey } = serie;
            const [ex, idx] = [current, serieIdx];
            cancelFill();
            fillTimer.current = window.setTimeout(() => {
              fillTimer.current = null;
              dispatch({ type: 'fillFromRecord', ex, serie: idx, reps: value, variantKey, target });
            }, REPS_FILL_DELAY_MS);
          }}
          onRpe={(value) => {
            dispatch({ type: 'setField', ex: current, serie: serieIdx, field: 'rpe', value });
          }}
          onValidate={() => {
            cancelFill();
            // Superset : une série de chaque en alternance, tant que le partenaire a des séries à faire.
            const partner = canValidate(serie) ? supersetNext(state, current) : null;
            focusAfterLast.current = partner === null && we.series.every((s, i) => i === serieIdx || s.validated);
            dispatch({
              type: 'validate',
              ex: current,
              serie: serieIdx,
              at: new Date().toISOString(),
            });
            if (partner !== null) setExIdx(partner);
          }}
          stopLabel={doneCount > 0 ? `Arrêter à ${seriesWord(doneCount)}` : null}
          onStop={() => {
            void stopExercise();
          }}
        />
      ) : (
        <div className={styles.doneBox}>
          <p className={styles.doneText}>
            <Icon name="check" size={18} /> Exercice terminé · {seriesWord(doneCount)}
          </p>
          <Button
            id={addSerieId}
            variant="secondary"
            icon="plus"
            onClick={() => {
              dispatch({ type: 'addSerie', ex: current });
            }}
          >
            Ajouter une série
          </Button>
        </div>
      )}

      <div role="group" className={styles.exNav} aria-label="Exercices de la séance">
        {current === 0 && hasWarmup ? (
          <Button
            variant="ghost"
            onClick={() => {
              setOnWarmup(true);
            }}
          >
            ‹ Échauffement
          </Button>
        ) : (
          <Button
            variant="ghost"
            disabled={current === 0}
            onClick={() => {
              setExIdx(current - 1);
            }}
          >
            ‹ Exercice précédent
          </Button>
        )}
        {current < total - 1 ? (
          <Button
            id={nextExId}
            variant="ghost"
            onClick={() => {
              setExIdx(current + 1);
            }}
          >
            Exercice suivant ›
          </Button>
        ) : (
          <Button
            variant="ghost"
            icon="plus"
            onClick={() => {
              setBonusOpen(true);
            }}
          >
            Exercice bonus
          </Button>
        )}
      </div>

      {moodSection}

      <RecordsSheet
        open={recordsOpen && exercise !== undefined}
        onClose={() => {
          setRecordsOpen(false);
        }}
        exerciseId={we.exerciseId}
        exerciseName={name}
        variants={variants}
        variantKey={activeKey}
        targetReps={serie?.target?.reps ?? null}
        perfs={perfs}
        onSelectVariant={switchVariant}
        onPick={(row, variant) => {
          cancelFill();
          if (serieIdx >= 0) {
            dispatch({
              type: 'setTarget',
              ex: current,
              serie: serieIdx,
              // Ligne vide : la cible s'appuie sur le record voisin, comme à la saisie des reps.
              target: {
                ...(targetForReps(perfs, we.exerciseId, variant, String(row.reps)) ?? { reps: row.reps, weight: row.weight }),
                variantKey: variantKeyOf(variant),
              },
            });
          }
          setRecordsOpen(false);
        }}
      />
      {setupOpen && (
        <SetupSheet
          open
          onClose={() => {
            setSetupOpen(false);
          }}
          title={manyVariants ? `${name} · ${activeVariantName}` : name}
          variantName={manyVariants ? activeVariantName : null}
          initialGeneral={manyVariants ? setupGeneral : setup}
          initialVariant={manyVariants ? setupOwn : ''}
          onSave={saveSetup}
        />
      )}
      {bonusSheet}
      {optionsSheet}
    </div>
  );
}

interface WarmupSetsProps {
  we: WorkoutExercise;
  onChange: (index: number, field: 'reps' | 'kg', value: string) => void;
  onRemove: (index: number) => void;
}

/** Séries de chauffe : atténuées, jamais validées ni classées (hors performances et PR). */
function WarmupSets({ we, onChange, onRemove }: WarmupSetsProps) {
  const step = (index: number, field: 'reps' | 'kg', dir: 1 | -1): void => {
    const w = we.warmupSets[index];
    if (!w) return;
    const next = field === 'reps' ? stepReps(w.reps, dir) : stepWeight(w.kg, dir);
    if (next !== null && next !== w[field]) onChange(index, field, next);
  };
  return (
    <div className={styles.warmupSets}>
      {we.warmupSets.length > 0 && (
        <ul className={styles.warmupSetList} aria-label={`Séries de chauffe — ${we.name}`}>
          {we.warmupSets.map((w, i) => (
            <li key={i} className={styles.warmupSet}>
              <span className={styles.warmupSetN}>Chauffe</span>
              <IconButton
                icon="trash"
                label={`Supprimer la série de chauffe ${String(i + 1)}`}
                onClick={() => {
                  onRemove(i);
                }}
              />
              <div className={styles.warmupFields}>
                <span className={styles.warmupGroup}>
                  <StepButton
                    dir="minus"
                    label="Retirer une rep (chauffe)"
                    onClick={() => {
                      step(i, 'reps', -1);
                    }}
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Reps"
                    aria-label={`Reps de la série de chauffe ${String(i + 1)}`}
                    value={w.reps}
                    className={styles.warmupInput}
                    onChange={(e) => {
                      onChange(i, 'reps', e.target.value);
                    }}
                  />
                  <StepButton
                    dir="plus"
                    label="Ajouter une rep (chauffe)"
                    onClick={() => {
                      step(i, 'reps', 1);
                    }}
                  />
                </span>
                <span aria-hidden="true">×</span>
                <span className={styles.warmupGroup}>
                  <StepButton
                    dir="minus"
                    label="Retirer 0,5 kg (chauffe)"
                    onClick={() => {
                      step(i, 'kg', -1);
                    }}
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="kg"
                    aria-label={`Poids de la série de chauffe ${String(i + 1)}`}
                    value={w.kg}
                    className={styles.warmupInput}
                    onChange={(e) => {
                      onChange(i, 'kg', e.target.value);
                    }}
                  />
                  <StepButton
                    dir="plus"
                    label="Ajouter 0,5 kg (chauffe)"
                    onClick={() => {
                      step(i, 'kg', 1);
                    }}
                  />
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface DoneSeriesProps {
  we: WorkoutExercise;
  prs: (ReportPrKind | null)[];
  /** Série dont la pastille s'anime (record battu à l'instant). */
  burstSerie: number | null;
  variants: Variant[];
  /** Rouvre la série (déverrouillage) pour la corriger. */
  onEdit: (serie: number) => void;
}

/** Séries validées de l'exercice, chacune déverrouillable pour correction. */
function DoneSeries({ we, prs, burstSerie, variants, onEdit }: DoneSeriesProps) {
  const done = we.series.map((s, i) => ({ s, i })).filter(({ s }) => s.validated);
  if (done.length === 0) return null;
  const multi = variants.length > 1;
  return (
    <ul className={styles.done} aria-label="Séries faites">
      {done.map(({ s, i }) => {
        const v = variants.find((x) => isSameVariant(x, s.variantKey));
        return (
          <li key={i} className={styles.doneRow}>
            <span className={styles.doneN}>S{i + 1}</span>
            <span className={styles.doneValue}>
              {s.reps} × {formatWeight(s.kg)}{' '}
              <span className={styles.doneMeta}>
                kg · RPE {formatDecimal(s.rpe)}
                {multi && ` · ${variantLabel(v?.name ?? s.variantKey)}`}
              </span>
            </span>
            <span className={styles.doneActions}>
              {prs[i] && (
                <Badge tone="pr" className={i === burstSerie ? styles.prBurst : undefined}>
                  {PR_BADGE[prs[i]]}
                </Badge>
              )}
              <button
                type="button"
                className={styles.editBtn}
                aria-label={`Modifier la série ${String(i + 1)}`}
                onClick={() => {
                  onEdit(i);
                }}
              >
                Modifier
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Bouton − / + d'un champ numérique (cible tactile de 44 px). */
function StepButton({
  dir,
  label,
  onClick,
}: {
  dir: 'minus' | 'plus';
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={styles.stepBtn} aria-label={label} onClick={onClick}>
      <span aria-hidden="true">{dir === 'minus' ? '−' : '+'}</span>
    </button>
  );
}

interface SerieFormProps {
  serie: SerieEntry;
  n: number;
  /** « Mes records » indisponible tant que l'exercice (et ses variantes) n'est pas connu. */
  recordsAvailable: boolean;
  onOpenRecords: () => void;
  /** Supprime cette série à faire ; `null` si c'est la dernière de l'exercice. */
  onRemove: (() => void) | null;
  onChange: (field: 'reps' | 'kg', value: string) => void;
  onRpe: (value: number) => void;
  onValidate: () => void;
  stopLabel: string | null;
  onStop: () => void;
}

/** Phrase de la cible ; le record voisin qui la fixe est rappelé entre parenthèses. */
function targetText(serie: SerieEntry): string {
  const { target } = serie;
  if (!target) return 'Pas encore de cible · ouvre « Mes records »';
  const { reps, weight, from } = target;
  const source = from ? ` (record ${String(from.reps)} × ${formatWeight(from.weight)} kg)` : '';
  if (weight !== null) return `Cible : battre ${String(reps)} × ${formatWeight(weight)} kg${source}`;
  if (!from) return `Cible : prise de données à ${String(reps)} reps`;
  if (from.reps < reps) return `Cible : PR dès ${String(reps)} × ${formatWeight(from.weight)} kg${source}`;
  return `Cible : prise de données au-dessus de ${formatWeight(from.weight)} kg${source}`;
}

/** Saisie de la série en cours : cible, reps, charge, RPE et validation. */
function SerieForm({
  serie,
  n,
  recordsAvailable,
  onOpenRecords,
  onRemove,
  onChange,
  onRpe,
  onValidate,
  stopLabel,
  onStop,
}: SerieFormProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const repsId = useId();
  const kgId = useId();
  /** Même chemin que la saisie au clavier (la cible suit les reps). */
  const step = (field: 'reps' | 'kg', dir: 1 | -1): void => {
    const next = field === 'reps' ? stepReps(serie.reps, dir) : stepWeight(serie.kg, dir);
    if (next !== null && next !== serie[field]) onChange(field, next);
  };
  return (
    <section className={styles.form} aria-labelledby="serie-title">
      <div className={styles.serieHead}>
        <h2 id="serie-title" ref={titleRef} tabIndex={-1} className={styles.serieTitle}>
          Série {n}
        </h2>
        <span className={styles.serieActions}>
          {onRemove && (
            <IconButton icon="trash" label={`Supprimer la série ${String(n)}`} onClick={onRemove} />
          )}
          <button
            type="button"
            className={styles.recordsBtn}
            onClick={onOpenRecords}
            disabled={!recordsAvailable}
          >
            <Icon name="table" size={16} />
            Mes records
          </button>
        </span>
      </div>

      <p className={cx(styles.target, serie.target && styles.targetOn)}>
        <span className={styles.dot} aria-hidden="true" />
        {targetText(serie)}
      </p>

      <div className={styles.inputs}>
        <div className={styles.inputBox}>
          <label className={styles.inputLabel} htmlFor={repsId}>
            Reps
          </label>
          <div className={styles.stepRow}>
            <StepButton
              dir="minus"
              label="Retirer une rep"
              onClick={() => {
                step('reps', -1);
              }}
            />
            <input
              id={repsId}
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={serie.reps}
              onChange={(e) => {
                onChange('reps', e.target.value);
              }}
              className={styles.input}
            />
            <StepButton
              dir="plus"
              label="Ajouter une rep"
              onClick={() => {
                step('reps', 1);
              }}
            />
          </div>
        </div>
        <div className={styles.inputBox}>
          <label className={styles.inputLabel} htmlFor={kgId}>
            Poids (kg)
          </label>
          <div className={styles.stepRow}>
            <StepButton
              dir="minus"
              label="Retirer 0,5 kg"
              onClick={() => {
                step('kg', -1);
              }}
            />
            <input
              id={kgId}
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={serie.kg}
              onChange={(e) => {
                onChange('kg', e.target.value);
              }}
              className={styles.input}
            />
            <StepButton
              dir="plus"
              label="Ajouter 0,5 kg"
              onClick={() => {
                step('kg', 1);
              }}
            />
          </div>
        </div>
      </div>

      <span className={styles.inputLabel} id="rpe-label">
        RPE
      </span>
      <div role="radiogroup" aria-labelledby="rpe-label" className={styles.rpes}>
        {RPES.map((r) => (
          <Pill
            key={r}
            selected={serie.rpe === r}
            onSelect={() => {
              onRpe(r);
            }}
          >
            {r}
          </Pill>
        ))}
      </div>

      <div className={styles.spacer} />

      <div className={styles.validateBar}>
        <Button
          variant="accent"
          icon="check"
          fullWidth
          disabled={!canValidate(serie)}
          onClick={() => {
            onValidate();
            // Pas de focus sur un champ (le clavier s'ouvrirait à chaque série) : on reste sur le titre.
            titleRef.current?.focus({ preventScroll: true });
          }}
        >
          Valider la série
        </Button>
      </div>
      {stopLabel && (
        <button type="button" className={styles.stop} onClick={onStop}>
          {stopLabel}
        </button>
      )}
    </section>
  );
}

/** « 1 série », « 3 séries ». */
function seriesLabel(n: number): string {
  return `${String(n)} série${n > 1 ? 's' : ''}`;
}
