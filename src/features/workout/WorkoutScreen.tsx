import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import type { Exercise, Performance, Variant } from '@/domain/model';
import { ALL_VARIANTS, coachBlock, setSetups, setupFor } from '@/domain/journal';
import { variantLabel } from '@/domain/variants';
import { canValidate, supersetNext, targetForReps, type WorkoutState } from '@/domain/workout';
import { useExercises, useJournal, usePerformances, useSessions, retryFailed } from '@/data/queries';
import { Button, cx, Field, Icon, Pill, Skeleton, useConfirm, useSwipe, useToast, useGoBack } from '@/ui';
import { DoneSeries } from './DoneSeries';
import { ExerciseNotes } from './ExerciseNotes';
import { MoodSection } from './MoodSection';
import { OptionsSheet } from './OptionsSheet';
import { SerieForm } from './SerieForm';
import { WarmupList } from './WarmupList';
import { WarmupSets } from './WarmupSets';
import { WorkoutHeader } from './WorkoutHeader';
import { DATA_ERROR_MESSAGE, useFinishWorkout } from './useFinishWorkout';
import { useRepsFill } from './useRepsFill';
import { plural } from '@/domain/text';
import { AddExerciseSheet } from './AddExerciseSheet';
import { EnergyMeter } from './EnergyMeter';
import { isSameVariant, livePrKinds, prSignature, variantKeyOf, variantsOf } from './livePr';
import { NewVariantSheet } from './NewVariantSheet';
import { RecordsSheet } from './RecordsSheet';
import { SetupSheet } from './SetupSheet';
import { sessionCode } from './sessionCode';
import { loadActiveWorkout, saveActiveWorkout } from './storage';
import { useJournalSync } from './useJournalSync';
import { useRecordBurst } from './useRecordBurst';
import { WorkoutProvider, useWorkout } from './WorkoutContext';
import styles from './WorkoutScreen.module.css';

const NO_PERFS: Performance[] = [];
const NO_EXERCISES: Exercise[] = [];

/** Premier exercice qui a encore une série à faire (sinon le dernier). */
function firstPendingIndex(state: WorkoutState): number {
  const i = state.exercises.findIndex((e) => !e.stoppedEarly && e.series.some((s) => !s.validated));
  return i >= 0 ? i : Math.max(0, state.exercises.length - 1);
}

const SETUP_ERROR_MESSAGE = 'Réglage non enregistré : vérifie ta connexion.';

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
  const goBack = useGoBack('/');
  const toast = useToast();
  const confirm = useConfirm();
  const exercisesQuery = useExercises();
  const perfsQuery = usePerformances();
  const sessionsQuery = useSessions();
  const [exIdx, setExIdx] = useState(() => firstPendingIndex(state));
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [bonusOpen, setBonusOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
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
  const { finishing, finish } = useFinishWorkout({ exercises, perfs, dataReady, dataError });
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
  const { scheduleFill, cancelFill } = useRepsFill();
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

  const retryData = retryFailed(perfsQuery, exercisesQuery);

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
          ? `« ${we.name} » sort de cette séance : ${plural(done, 'série')} validée${done > 1 ? 's' : ''} ne ${done > 1 ? 'seront' : 'sera'} pas enregistrée${done > 1 ? 's' : ''}.`
          : `« ${we.name} » sort de cette séance. Ton programme ne change pas.`,
      confirmLabel: 'Retirer',
      danger: true,
    });
    if (!ok) return;
    dispatch({ type: 'removeExercise', ex: current });
    setExIdx(Math.max(0, Math.min(current, total - 2)));
  };

  const code = sessionsQuery.data
    ? sessionCode(sessionsQuery.data, state.sessionId, state.cycle)
    : null;
  const header = (
    <WorkoutHeader
      title={code ? `${code} : ${state.sessionName}` : state.sessionName}
      step={total === 0 ? null : showWarmup ? 'Échauffement' : `Exercice ${String(current + 1)} sur ${String(total)}`}
      done={doneSeries}
      planned={plannedSeries}
      finishing={finishing}
      canFinish={dataReady}
      onBack={goBack}
      onOptions={() => {
        setOptionsOpen(true);
      }}
      onFinish={() => {
        void finish();
      }}
    />
  );

  const moodSection = (
    <MoodSection
      mood={state.mood}
      open={moodOpen}
      onToggle={() => {
        setMoodOpen((o) => !o);
      }}
      onChange={(mood) => {
        dispatch({ type: 'setMood', mood });
      }}
    />
  );

  const warmupDone = state.warmup.filter((w) => w.done).length;
  const optionsSheet = (
    <OptionsSheet
      open={optionsOpen}
      date={state.date}
      exerciseName={we?.name ?? null}
      onClose={() => {
        setOptionsOpen(false);
      }}
      onDate={(date) => {
        dispatch({ type: 'setDate', date });
      }}
      onRemoveExercise={() => {
        void removeExercise();
      }}
      onAbandon={() => {
        void abandon();
      }}
    />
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
        <section className={styles.warmupCard}>
          <WarmupList
            warmup={state.warmup}
            onToggle={(index) => {
              dispatch({ type: 'toggleWarmup', index });
            }}
          />
        </section>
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
  const coach = {
    general: exercise?.coachNotes ?? '',
    own: setupFor(journalQuery.data?.coachNotes, we.exerciseId, setupKey),
  };
  const setupPair = {
    general: setupFor(journalQuery.data?.setups, we.exerciseId, ALL_VARIANTS),
    own: setupFor(journalQuery.data?.setups, we.exerciseId, setupKey),
  };
  const setup = coachBlock(setupPair.general, setupPair.own);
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
          Prévu : <strong>{plural(we.plannedSeries, 'série')}</strong>
          {we.series.length !== we.plannedSeries && ` · ${plural(we.series.length, 'série')} aujourd’hui`}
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

      <ExerciseNotes
        noteKey={`${String(current)}-${setupKey}`}
        coach={coach}
        setup={exercise ? setupPair : null}
        variantName={activeVariantName}
        manyVariants={manyVariants}
        canEdit={journalQuery.isSuccess}
        onEditSetup={() => {
          setSetupOpen(true);
        }}
      />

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
            scheduleFill({ ex: current, serie: serieIdx, reps: value, variantKey: serie.variantKey, target });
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
          stopLabel={doneCount > 0 ? `Arrêter à ${plural(doneCount, 'série')}` : null}
          onStop={() => {
            void stopExercise();
          }}
        />
      ) : (
        <div className={styles.doneBox}>
          <p className={styles.doneText}>
            <Icon name="check" size={18} /> Exercice terminé · {plural(doneCount, 'série')}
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
          initialGeneral={manyVariants ? setupPair.general : setup}
          initialVariant={manyVariants ? setupPair.own : ''}
          onSave={saveSetup}
        />
      )}
      {bonusSheet}
      {optionsSheet}
    </div>
  );
}
