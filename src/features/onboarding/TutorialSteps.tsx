import { useState, type ReactNode, type Ref } from 'react';
import { canSetCycleLength } from '@/domain/cycles';
import type { CycleId, CycleState, IsoDate } from '@/domain/model';
import { CatalogPicker } from '@/features/exercises';
import { ErrorNotice, Icon, Segmented, Skeleton } from '@/ui';
import { cyclePreview, lengthChoices, plannedCycle, shortWeeks } from './tutorialModel';
import styles from './Tutorial.module.css';

/** Titre d'étape : sur-titre citron, titre focalisé à chaque changement d'étape, texte. */
function StepHead({ kicker, title, headingRef, children }: { kicker?: string; title: string; headingRef: Ref<HTMLHeadingElement>; children?: ReactNode }) {
  return (
    <div className={styles.head}>
      {kicker && <p className={styles.kicker}>{kicker}</p>}
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>{title}</h1>
      {children}
    </div>
  );
}

interface StepProps { headingRef: Ref<HTMLHeadingElement> }

/* ---------- 0. Accueil ---------- */

const PROMISES = [
  { text: 'Comprendre la méthode', time: '1 min' },
  { text: 'Régler ton cycle', time: '20 s' },
  { text: 'Choisir tes exercices', time: '30 s' },
  { text: 'Savoir créer tes séances', time: '10 s' },
];

export function WelcomeStep({ headingRef }: StepProps) {
  return (
    <>
      <div className={styles.climb} aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={styles.climbCol}>
            <span className={styles.climbBar} data-last={i === 5 || undefined} style={{ height: `${String(40 + i * 18)}px` }} />
            <span className={styles.climbLabel} data-last={i === 5 || undefined}>{i === 5 ? 'Prochaine' : `S${String(i)}`}</span>
          </div>
        ))}
      </div>
      <StepHead title="Progresse à chaque séance." headingRef={headingRef}>
        <p className={styles.lead}>MyMuscle garde tes meilleures séries et te montre quoi battre la prochaine fois.</p>
      </StepHead>
      <div className={styles.card}>
        <p className={styles.cardLabel}>En 2 minutes</p>
        <ol className={styles.promises}>
          {PROMISES.map((p, i) => (
            <li key={p.text} className={styles.promise}>
              <span className={styles.num} aria-hidden="true">{i + 1}</span>
              <span className={styles.promiseText}>{p.text}</span>
              <span className={styles.muted}>{p.time}</span>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

/* ---------- 1. Cycles A / B ---------- */

const CYCLE_EXAMPLES: Record<CycleId, { name: string; muscle: string }[]> = {
  A: [{ name: 'Squat', muscle: 'Quadriceps' }, { name: 'Développé couché', muscle: 'Pectoraux' }, { name: 'Tractions', muscle: 'Dos' }],
  B: [{ name: 'Presse à cuisses', muscle: 'Quadriceps' }, { name: 'Développé incliné', muscle: 'Pectoraux' }, { name: 'Rowing barre', muscle: 'Dos' }],
};

export function CyclesStep({ headingRef }: StepProps) {
  const [shown, setShown] = useState<CycleId>('A');
  return (
    <>
      <StepHead kicker="La méthode · 1/3" title="Deux programmes qui alternent" headingRef={headingRef}>
        <p className={styles.text}>
          On les appelle <strong>cycle A</strong> et <strong>cycle B</strong>. Toutes les 2 semaines, tu changes : mêmes muscles,
          autres exercices. Tu progresses sans t’user ni t’ennuyer.
        </p>
      </StepHead>
      <div className={styles.blocks} role="group" aria-label="Voir un cycle">
        {(['A', 'B', 'A', 'B'] as const).map((l, i) => (
          <button key={i} type="button" className={styles.block} aria-pressed={l === shown} onClick={() => { setShown(l); }}>
            <span className={styles.blockLetter}>{l}</span>
            <span className={styles.muted}>2 sem.</span>
          </button>
        ))}
      </div>
      <div className={styles.card} aria-live="polite">
        <p className={styles.muted}>Exemple · séance du cycle <strong className={styles.accent}>{shown}</strong></p>
        <ul className={styles.rows}>
          {CYCLE_EXAMPLES[shown].map((e) => (
            <li key={e.name} className={styles.row}><span>{e.name}</span><span className={styles.muted}>{e.muscle}</span></li>
          ))}
        </ul>
      </div>
      <p className={styles.note}>Touche A ou B pour comparer. Une semaine ratée ? Tu peux reporter le changement.</p>
    </>
  );
}

/* ---------- 2. La cible avant chaque série ---------- */

const RECORDS = [
  { reps: 4, kg: '100 kg' }, { reps: 5, kg: null }, { reps: 6, kg: '92,5 kg' }, { reps: 7, kg: '87,5 kg' }, { reps: 8, kg: '82,5 kg' },
];

export function TargetStep({ headingRef }: StepProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const row = RECORDS.find((r) => r.reps === picked);
  return (
    <>
      <StepHead kicker="La méthode · 2/3" title="Avant chaque série, choisis quoi battre" headingRef={headingRef}>
        <p className={styles.text}>
          L’app garde ta meilleure charge pour chaque nombre de répétitions (reps). <strong>Touche une ligne</strong> : c’est ta cible.
        </p>
        <p className={styles.note}>Exemple : tes meilleures séries au squat</p>
      </StepHead>
      <div className={styles.table} role="group" aria-label="Tes records au squat">
        {RECORDS.map((r) => (
          <button
            key={r.reps}
            type="button"
            className={styles.record}
            aria-pressed={r.reps === picked}
            data-hint={picked === null || undefined}
            onClick={() => { setPicked(r.reps); }}
          >
            <span className={styles.recordReps}>{r.reps} reps</span>
            <span className={styles.recordKg} data-empty={!r.kg || undefined}>{r.kg ?? 'à conquérir'}</span>
          </button>
        ))}
      </div>
      <div className={styles.target} data-on={row ? true : undefined} aria-live="polite">
        <p className={styles.targetTitle}>
          {!row ? 'Pas encore de cible' : row.kg ? `Cible : battre ${String(row.reps)} × ${row.kg}` : `Cible : prise de données à ${String(row.reps)} reps`}
        </p>
        <p className={styles.targetText}>
          {!row
            ? 'Touche une ligne du tableau.'
            : row.kg
              ? `${String(row.reps)} répétitions à ${row.kg} : fais plus lourd, ou une rep de plus, et c’est un nouveau record (un « PR »).`
              : `Tu n’as jamais fait de série à ${String(row.reps)} reps : la première devient ton record. On appelle ça une prise de données.`}
        </p>
      </div>
    </>
  );
}

/* ---------- 3. La forme du jour ---------- */

export function EnergyStep({ headingRef }: StepProps) {
  const [energy, setEnergy] = useState(8);
  const band = energy <= 3 ? 'low' : energy >= 8 ? 'high' : 'mid';
  return (
    <>
      <StepHead kicker="La méthode · 3/3" title="Écoute ta forme du jour" headingRef={headingRef}>
        <p className={styles.text}>Note ton énergie sur chaque exercice. Elle explique tes résultats dans le bilan.</p>
      </StepHead>
      <div className={styles.card} data-band={band}>
        <div className={styles.energyHead}>
          <span className={styles.muted}>Mon énergie · Squat</span>
          <span className={styles.energyValue}>{energy}/10</span>
        </div>
        <div className={styles.pile} role="group" aria-label="Énergie de 1 à 10">
          {Array.from({ length: 10 }, (_, k) => k + 1).map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`${String(i)} sur 10`}
              aria-pressed={i === energy}
              className={styles.pileBar}
              data-fill={i <= energy || undefined}
              style={{ height: `${String(22 + i * 4)}px` }}
              onClick={() => { setEnergy(i); }}
            />
          ))}
        </div>
        <p className={styles.small} aria-live="polite">
          {band === 'low'
            ? 'Faible, proche de la blessure : allège, ou arrête l’exercice.'
            : band === 'high'
              ? 'Bouillant : c’est le jour pour battre un record.'
              : 'Normal : fais ta séance comme prévue.'}
        </p>
      </div>
      <ul className={styles.rules}>
        <li className={styles.rule}>
          <span className={styles.dot} aria-hidden="true" />
          <p><strong>Tu fais selon ta forme.</strong> Le programme propose 3 ou 4 séries : fais-en une de plus, une de moins, ou arrête l’exercice.</p>
        </li>
        <li className={styles.rule}>
          <span className={styles.dot} aria-hidden="true" />
          <p><strong>À la fin,</strong> un résumé de ta séance avec tes nouveaux records, prêt à envoyer à ton coach.</p>
        </li>
      </ul>
    </>
  );
}

/* ---------- 4. Ton cycle ---------- */

interface CycleSetupProps extends StepProps {
  /** `undefined` tant que le cycle charge. */
  stored: CycleState | null | undefined;
  loadError: boolean;
  onRetryLoad: () => void;
  today: IsoDate;
  days: number;
  start: CycleId;
  onDays: (days: number) => void;
  onStart: (start: CycleId) => void;
  saveError: string | null;
}

export function CycleSetupStep({ headingRef, stored, loadError, onRetryLoad, today, days, start, onDays, onStart, saveError }: CycleSetupProps) {
  const head = (
    <StepHead kicker="Ton cycle" title="Combien de temps par cycle ?" headingRef={headingRef}>
      <p className={styles.text}>Si tu hésites, garde 2 semaines : c’est le rythme conseillé.</p>
    </StepHead>
  );
  if (stored === undefined) {
    return (
      <>
        {head}
        {loadError ? (
          <ErrorNotice message="Impossible de charger ton cycle. Vérifie ta connexion puis réessaie." onRetry={onRetryLoad} />
        ) : (
          <div aria-busy="true"><span className="visually-hidden">Chargement du cycle…</span><Skeleton height={180} /></div>
        )}
      </>
    );
  }
  const keepsCycle = stored !== null && plannedCycle(stored, today, stored.lengthDays, start) === null;
  // Même cycle qu'en cours : seules les durées qui ne finiraient pas le bloc avant aujourd'hui.
  const choices = lengthChoices(stored?.lengthDays ?? null).filter((d) => !stored || !keepsCycle || canSetCycleLength(stored, today, d));
  const preview = cyclePreview(plannedCycle(stored, today, days, start) ?? stored ?? { current: start, startedOn: today, lengthDays: days, extraDays: 0 }, today);
  return (
    <>
      {head}
      <div className={styles.field}>
        <p className={styles.fieldLabel}>Un cycle dure</p>
        <Segmented
          label="Durée d’un cycle"
          className={styles.segmented}
          options={choices.map((d) => ({ value: String(d), label: shortWeeks(d) }))}
          value={String(days)}
          onChange={(v) => { onDays(Number(v)); }}
        />
      </div>
      <div className={styles.field}>
        <p className={styles.fieldLabel}>{stored ? 'Cycle en cours' : 'Tu commences par'}</p>
        <Segmented
          label={stored ? 'Cycle en cours' : 'Cycle de départ'}
          className={styles.segmented}
          options={[{ value: 'A', label: 'Cycle A' }, { value: 'B', label: 'Cycle B' }]}
          value={start}
          onChange={onStart}
        />
        {stored && !keepsCycle && <p className={styles.note}>Changer de cycle le fait repartir d’aujourd’hui.</p>}
      </div>
      <div className={styles.card} aria-live="polite">
        <p className={styles.muted}>Aperçu</p>
        <p className={styles.preview}>
          Cycle <strong className={styles.accent}>{preview.current}</strong> jusqu’au {preview.until}, puis cycle <strong>{preview.next}</strong> à
          partir du {preview.from}
        </p>
      </div>
      {saveError && <p role="alert" className={styles.error}>{saveError}</p>}
      <p className={styles.note}>Modifiable à tout moment dans Réglages.</p>
    </>
  );
}

/* ---------- 5. Tes exercices ---------- */

interface ExercisesStepProps extends StepProps {
  owned: Set<string> | null;
  loadError: boolean;
  onRetryLoad: () => void;
  selected: ReadonlySet<string>;
  onSelect: (next: Set<string>) => void;
  addError: string | null;
}

export function ExercisesStep({ headingRef, owned, loadError, onRetryLoad, selected, onSelect, addError }: ExercisesStepProps) {
  return (
    <>
      <StepHead kicker="Tes exercices" title="Coche ceux que tu fais" headingRef={headingRef}>
        <p className={styles.text}>Avec leurs variantes (pause, prise serrée…). Tu pourras tout modifier.</p>
      </StepHead>
      {addError && <p role="alert" className={styles.error}>{addError}</p>}
      {owned ? (
        <CatalogPicker owned={owned} selected={selected} onChange={onSelect} />
      ) : loadError ? (
        <ErrorNotice message="Impossible de charger tes exercices. Vérifie ta connexion puis réessaie." onRetry={onRetryLoad} />
      ) : (
        <div aria-busy="true"><span className="visually-hidden">Chargement des exercices…</span><Skeleton height={240} /></div>
      )}
    </>
  );
}

/* ---------- 6. Crée tes séances A et B ---------- */

const PROGRAM_EXAMPLES: Record<CycleId, { name: string; rows: { name: string; sets: string }[] }> = {
  A: {
    name: 'Haut du corps',
    rows: [{ name: 'Développé couché', sets: '3 à 4 séries' }, { name: 'Tractions', sets: '3 séries' }, { name: 'Développé militaire', sets: '3 séries' }],
  },
  B: {
    name: 'Haut du corps B',
    rows: [{ name: 'Développé incliné', sets: '3 à 4 séries' }, { name: 'Rowing barre', sets: '3 séries' }, { name: 'Dips', sets: '3 séries' }],
  },
};

export function SessionsStep({ headingRef }: StepProps) {
  const [tab, setTab] = useState<CycleId>('A');
  const example = PROGRAM_EXAMPLES[tab];
  return (
    <>
      <StepHead kicker="Tes séances" title="Crée tes séances A et B" headingRef={headingRef}>
        <p className={styles.text}>Une séance = une liste d’exercices dans l’ordre. Tu en crées au moins une par cycle.</p>
      </StepHead>
      <div className={styles.mock}>
        <div className={styles.mockHead}>
          <span className={styles.mockTitle} aria-hidden="true">Programme</span>
          <Segmented
            label="Exemple : onglet du cycle"
            className={styles.mockTabs}
            options={[{ value: 'A', label: 'Cycle A' }, { value: 'B', label: 'Cycle B' }]}
            value={tab}
            onChange={setTab}
          />
        </div>
        <div className={styles.mockSession} aria-live="polite">
          <p className={styles.mockName}>{example.name}</p>
          <ul className={styles.rows}>
            {example.rows.map((r) => (
              <li key={r.name} className={styles.row}><span>{r.name}</span><span className={styles.muted}>{r.sets}</span></li>
            ))}
          </ul>
        </div>
        <div className={styles.mockAdd} aria-hidden="true">+ Ajouter une séance</div>
      </div>
      <ol className={styles.howTo}>
        <li><span className={styles.num} aria-hidden="true">1</span>Ouvre Programme et choisis l’onglet du cycle.</li>
        <li><span className={styles.num} aria-hidden="true">2</span>Touche « Ajouter une séance » et donne-lui un nom.</li>
        <li><span className={styles.num} aria-hidden="true">3</span>Ajoute tes exercices dans l’ordre, avec les séries prévues.</li>
      </ol>
      <p className={styles.note}>Puis la même chose pour le cycle B. Touche les onglets pour voir.</p>
    </>
  );
}

/* ---------- 7. Fin ---------- */

export interface SummaryItem { title: string; text: string; done: boolean }

export function DoneStep({ headingRef, skipped, summary }: StepProps & { skipped: boolean; summary: SummaryItem[] }) {
  const allDone = summary.every((s) => s.done);
  return (
    <>
      <span className={styles.doneMark} aria-hidden="true"><Icon name="check" size={36} /></span>
      <StepHead title={skipped ? 'Pas de souci.' : 'C’est prêt.'} headingRef={headingRef}>
        <p className={styles.lead}>
          {skipped
            ? 'Tout se règle plus tard, à ton rythme. L’accueil te rappellera la suite.'
            : allDone
              ? 'Tout est en place. Bonne séance !'
              : 'Il reste une étape avant ta première séance : construire tes séances A et B.'}
        </p>
      </StepHead>
      <ul className={styles.summary}>
        {summary.map((s) => (
          <li key={s.title} className={styles.summaryItem} data-done={s.done || undefined}>
            <span className={styles.summaryDot} aria-hidden="true">{s.done && <Icon name="check" size={14} />}</span>
            <span className={styles.summaryText}>
              <strong>{s.title}{s.done && <span className="visually-hidden"> (fait)</span>}</strong>{' '}
              <span className={styles.muted}>{s.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.note}>La base d’exercices reste dans Exercices › Ajouter exo base. Ce tutoriel : Réglages › Revoir le tutoriel.</p>
    </>
  );
}
