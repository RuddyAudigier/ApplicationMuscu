import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useCycleState, useExercises, useSaveCycleState, useSessions } from '@/data/queries';
import { cycleStatus, lengthLabel } from '@/domain/cycles';
import { todayIso } from '@/domain/dates';
import { ownedNames } from '@/domain/exerciseCatalog';
import type { CycleId } from '@/domain/model';
import { plural } from '@/domain/text';
import { addLabel, pendingFromCatalog, useAddFromCatalog } from '@/features/exercises';
import { useScreenBack } from '@/platform/screenBack';
import { Button, IconButton } from '@/ui';
import { markTutorialSeen, loadTutorial, saveTutorialStep } from './tutorialStorage';
import { cyclePreview, LAST_STEP, plannedCycle, PROGRESS_STEPS } from './tutorialModel';
import {
  CycleSetupStep,
  CyclesStep,
  DoneStep,
  EnergyStep,
  ExercisesStep,
  SessionsStep,
  TargetStep,
  WelcomeStep,
  type SummaryItem,
} from './TutorialSteps';
import styles from './Tutorial.module.css';

const SKIPPABLE_UNTIL = 5;
const CTA = ['C’est parti', 'Continuer', 'Continuer', 'Continuer', 'Valider mon cycle', '', 'Compris', 'Aller au Programme'];

/** Arrivée depuis l'accueil (`resume`) : reprise à l'étape enregistrée ; sinon (Réglages) depuis le début. */
function initialStep(resume: boolean): number {
  const step = resume ? loadTutorial().step : 0;
  return step >= 0 && step < LAST_STEP ? step : 0;
}

/**
 * Tutoriel de premier lancement, plein écran : la méthode (3 écrans), le cycle, la base d'exercices,
 * comment créer ses séances, puis un récapitulatif. Rien n'est bloquant : chaque étape se passe.
 */
export function TutorialScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const today = todayIso();
  const resume = (location.state as { resume?: boolean } | null)?.resume === true;
  const [step, setStep] = useState(() => initialStep(resume));
  const [skipped, setSkipped] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const cycleQuery = useCycleState();
  const exercisesQuery = useExercises();
  const sessionsQuery = useSessions();
  const saveCycle = useSaveCycleState();
  const { add, pending: adding } = useAddFromCatalog();

  // Choix du cycle : `null` = valeur actuelle (ou proposée pour un compte neuf).
  const [daysChoice, setDaysChoice] = useState<number | null>(null);
  const [startChoice, setStartChoice] = useState<CycleId | null>(null);
  const [cycleError, setCycleError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [added, setAdded] = useState(0);
  const [addError, setAddError] = useState<string | null>(null);

  const stored = cycleQuery.isSuccess ? cycleQuery.data : undefined;
  const days = daysChoice ?? stored?.lengthDays ?? 14;
  const start = startChoice ?? (stored ? cycleStatus(stored, today).current : 'A');
  const owned = useMemo(() => (exercisesQuery.data ? ownedNames(exercisesQuery.data) : null), [exercisesQuery.data]);
  const toAdd = owned ? pendingFromCatalog(selected, owned) : [];

  const go = useCallback((next: number) => {
    setCycleError(null);
    setAddError(null);
    if (next >= LAST_STEP) markTutorialSeen();
    else saveTutorialStep(next);
    setStep(next);
  }, []);

  // Chaque étape annonce son titre aux lecteurs d'écran (focus), sans faire défiler l'animation.
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  // Retour Android : étape précédente (sauf accueil et fin, où il garde son rôle habituel).
  const onBack = useCallback(() => {
    if (step <= 0 || step >= LAST_STEP) return false;
    go(step - 1);
    return true;
  }, [step, go]);
  useScreenBack(onBack);

  const skip = (): void => {
    setSkipped(true);
    go(LAST_STEP);
  };

  const validateCycle = (): void => {
    if (stored === undefined) return;
    const next = plannedCycle(stored, today, days, start);
    if (!next) {
      go(5);
      return;
    }
    setCycleError(null);
    saveCycle.mutate(next, {
      onSuccess: () => {
        go(5);
      },
      onError: () => {
        setCycleError('Ton cycle n’a pas pu être enregistré (pas de réseau ?). Réessaie, ou règle-le plus tard dans Réglages.');
      },
    });
  };

  const addExercises = (): void => {
    if (toAdd.length === 0) {
      go(6);
      return;
    }
    setAddError(null);
    add(toAdd, (o) => {
      setAdded((n) => n + o.added);
      if (o.ok) go(6);
      else setAddError(`${o.message}. Réessaie, ou continue et ajoute-les plus tard depuis Exercices.`);
    });
  };

  const primary = (): void => {
    if (step === 4) validateCycle();
    else if (step === 5) addExercises();
    else if (step === LAST_STEP) void navigate('/program', { replace: true });
    else go(step + 1);
  };

  const summary = ((): SummaryItem[] => {
    const hasSessions = (sessionsQuery.data?.length ?? 0) > 0;
    const sessions: SummaryItem = hasSessions
      ? { title: 'Tes séances', text: 'Déjà dans ton Programme', done: true }
      : { title: 'Tes séances A et B', text: skipped ? 'Dans Programme' : 'À créer dans Programme, comme tu viens de voir', done: false };
    const exercises: SummaryItem = added > 0
      ? { title: plural(added, 'exercice ajouté', 'exercices ajoutés'), text: 'Avec leurs variantes', done: true }
      : { title: 'Tes exercices', text: 'Plus tard, depuis Exercices › Ajouter exo base', done: false };
    // Cycle enregistré ici ou déjà réglé avant (tutoriel revu) : son aperçu ; sinon où le régler.
    const state = cycleQuery.data;
    const p = state ? cyclePreview(state, today) : null;
    const cycle: SummaryItem = state && p
      ? { title: `Cycle ${p.current} · ${lengthLabel(state.lengthDays)} par cycle`, text: `Cycle ${p.next} à partir du ${p.from}`, done: true }
      : { title: 'Ton cycle', text: 'À régler dans Réglages › Entraînement', done: false };
    return [cycle, exercises, sessions];
  })();

  const busy = (step === 4 && (saveCycle.isPending || stored === undefined)) || (step === 5 && (adding || owned === null));
  const ctaLabel = step === 5 ? addLabel(toAdd.length, 'Je les ajouterai plus tard') : CTA[step];
  const failed = (step === 4 && cycleError !== null) || (step === 5 && addError !== null);

  return (
    <div className={styles.screen}>
      <div className={styles.top}>
        {step >= 1 && step < LAST_STEP ? (
          <IconButton icon="back" label="Étape précédente" variant="surface" onClick={() => { go(step - 1); }} />
        ) : (
          <span className={styles.topSpacer} />
        )}
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Progression du tutoriel"
          aria-valuemin={0}
          aria-valuemax={PROGRESS_STEPS}
          aria-valuenow={Math.min(step, PROGRESS_STEPS)}
          aria-valuetext={`Étape ${String(Math.min(step, PROGRESS_STEPS))} sur ${String(PROGRESS_STEPS)}`}
          data-hidden={step === 0 || step === LAST_STEP || undefined}
        >
          {Array.from({ length: PROGRESS_STEPS }, (_, i) => (
            <span key={i} className={styles.segment} data-on={i < step || undefined} />
          ))}
        </div>
        {step <= SKIPPABLE_UNTIL ? (
          <button type="button" className={styles.skip} onClick={skip}>Passer</button>
        ) : (
          <span className={styles.topSpacer} />
        )}
      </div>

      <div key={step} className={styles.body}>
        {step === 0 && <WelcomeStep headingRef={headingRef} />}
        {step === 1 && <CyclesStep headingRef={headingRef} />}
        {step === 2 && <TargetStep headingRef={headingRef} />}
        {step === 3 && <EnergyStep headingRef={headingRef} />}
        {step === 4 && (
          <CycleSetupStep
            headingRef={headingRef}
            stored={stored}
            loadError={cycleQuery.isError}
            onRetryLoad={() => { void cycleQuery.refetch(); }}
            today={today}
            days={days}
            start={start}
            onDays={setDaysChoice}
            onStart={setStartChoice}
            saveError={cycleError}
          />
        )}
        {step === 5 && (
          <ExercisesStep
            headingRef={headingRef}
            owned={owned}
            loadError={exercisesQuery.isError}
            onRetryLoad={() => { void exercisesQuery.refetch(); }}
            selected={selected}
            onSelect={setSelected}
            addError={addError}
          />
        )}
        {step === 6 && <SessionsStep headingRef={headingRef} />}
        {step === LAST_STEP && <DoneStep headingRef={headingRef} skipped={skipped} summary={summary} />}
      </div>

      <div className={styles.footer}>
        <Button variant="accent" size="lg" fullWidth loading={busy && (saveCycle.isPending || adding)} disabled={busy} onClick={primary}>
          {failed ? 'Réessayer' : ctaLabel}
        </Button>
        {failed && (
          <button type="button" className={styles.secondary} onClick={() => { go(step + 1); }}>
            {step === 4 ? 'Continuer sans enregistrer' : 'Continuer sans les ajouter'}
          </button>
        )}
        {step === LAST_STEP && (
          <button type="button" className={styles.secondary} onClick={() => { void navigate('/', { replace: true }); }}>
            Aller à l’accueil
          </button>
        )}
      </div>
    </div>
  );
}
