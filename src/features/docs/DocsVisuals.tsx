import { Icon, type IconName } from '@/ui';
import styles from './Docs.module.css';

/** Frise des cycles : blocs A et B de 2 semaines qui alternent, bascule le lundi. */
export function CycleTimeline() {
  const blocks = ['A', 'B', 'A', 'B'] as const;
  return (
    <figure className={styles.figure}>
      <div className={styles.timeline} aria-hidden="true">
        {blocks.map((cycle, i) => (
          <div key={i} className={styles.block} data-cycle={cycle} data-now={i === 1 || undefined}>
            <span className={styles.blockLetter}>{cycle}</span>
            <span className={styles.weeks}>
              <span />
              <span />
            </span>
            {i === 1 && <span className={styles.now}>En cours</span>}
          </div>
        ))}
      </div>
      <figcaption className={styles.caption}>
        Blocs de 1 à 4 semaines (2 par défaut) : A, B, A, B… La bascule se fait le lundi, et une semaine manquée se reporte.
      </figcaption>
    </figure>
  );
}

const STEPS: { icon: IconName; label: string }[] = [
  { icon: 'play', label: 'Échauffement' },
  { icon: 'table', label: 'Tentative choisie' },
  { icon: 'check', label: 'Série validée' },
  { icon: 'trend', label: 'PR détecté' },
  { icon: 'share', label: 'Compte rendu' },
];

/** Déroulé d'une séance, de l'échauffement au compte rendu. */
export function SessionFlow() {
  return (
    <ol className={styles.flow}>
      {STEPS.map((s, i) => (
        <li key={s.label} className={styles.flowStep}>
          <span className={styles.flowIcon} data-last={i === STEPS.length - 1 || undefined}>
            <Icon name={s.icon} size={20} />
          </span>
          <span className={styles.flowLabel}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

/** Carte d'une série validée, comme pendant la séance. */
export function SerieCard() {
  return (
    <div className={styles.serie} aria-label="Exemple : série 3, 8 répétitions à 52,5 kg, RPE 9, PR charge">
      <span className={styles.serieNum}>Série 3</span>
      <span className={styles.serieMain}>
        8 <small>reps</small> × 52,5 <small>kg</small>
      </span>
      <span className={styles.serieRpe}>RPE 9</span>
      <span className={styles.badgePr}>PR charge</span>
    </div>
  );
}

const ROWS: { reps: number; kg: string | null; fresh?: boolean }[] = [
  { reps: 1, kg: '100' },
  { reps: 2, kg: '95' },
  { reps: 3, kg: null },
  { reps: 4, kg: '90', fresh: true },
  { reps: 5, kg: '87,5' },
  { reps: 6, kg: null },
];

/** Extrait du tableau « Mes records » : la meilleure charge par nombre de reps, cases vides à conquérir. */
export function RecordsMini() {
  return (
    <table className={styles.mini}>
      <caption className="visually-hidden">Exemple de tableau des records</caption>
      <thead>
        <tr>
          <th scope="col">Reps</th>
          <th scope="col">Poids</th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map((r) => (
          <tr key={r.reps} data-fresh={r.fresh || undefined}>
            <th scope="row">{r.reps}</th>
            <td data-empty={r.kg === null || undefined}>{r.kg === null ? 'à conquérir' : `${r.kg} kg`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const KINDS: { tone: 'pr' | 'even' | 'down' | 'data'; label: string; rule: string; example: string }[] = [
  { tone: 'pr', label: 'PR charge', rule: 'Mêmes reps, plus lourd', example: '5 × 100 → 5 × 102,5' },
  { tone: 'pr', label: 'PR reps', rule: 'Même charge, plus de reps', example: '3 × 100 → 4 × 100' },
  { tone: 'pr', label: 'PR hybride', rule: 'Plus de reps et plus lourd', example: '3 × 100 → 4 × 105' },
  { tone: 'even', label: 'Égalé', rule: 'Mêmes reps, même charge', example: '5 × 100 → 5 × 100' },
  { tone: 'down', label: 'En dessous', rule: 'Une série passée fait mieux', example: '10 × 100 → 8 × 100' },
  { tone: 'data', label: 'Prise de données', rule: 'Aucune référence : compte comme un PR', example: 'Premier passage' },
];

/** Classements d'une série face à l'historique. */
export function PrKinds() {
  return (
    <ul className={styles.kinds}>
      {KINDS.map((k) => (
        <li key={k.label} className={styles.kind}>
          <span className={styles.kindBadge} data-tone={k.tone}>{k.label}</span>
          <span className={styles.kindRule}>{k.rule}</span>
          <span className={styles.kindExample}>{k.example}</span>
        </li>
      ))}
    </ul>
  );
}

/** « Pausé H:B » : pause en haut, pause en bas, sur le trajet de la charge. */
export function PauseDiagram() {
  return (
    <div className={styles.variantCard}>
      <p className={styles.variantName}>
        Pausé <span>2</span>:<span>0</span>
      </p>
      <div className={styles.rom} aria-hidden="true">
        <span className={styles.romEnd} data-active="true">Haut · 2 s</span>
        <span className={styles.romLine} />
        <span className={styles.romEnd}>Bas · 0 s</span>
      </div>
      <p className={styles.variantText}>Secondes de pause en haut : en bas. « Pausé 0:2 » = 2 s en bas.</p>
    </div>
  );
}

const PHASES = [
  { n: '3', label: 'Descente' },
  { n: '1', label: 'Bas' },
  { n: '3', label: 'Montée' },
  { n: '0', label: 'Haut' },
];

/** « Tempo E.B.C.H » : 4 phases chronométrées. */
export function TempoDiagram() {
  return (
    <div className={styles.variantCard}>
      <p className={styles.variantName}>
        Tempo <span>3.1.3.0</span>
      </p>
      <div className={styles.tempo} aria-hidden="true">
        {PHASES.map((p) => (
          <span key={p.label} className={styles.phase} style={{ flexGrow: Math.max(Number(p.n), 0.6) }}>
            <strong>{p.n}</strong>
            {p.label}
          </span>
        ))}
      </div>
      <p className={styles.variantText}>Excentrique . pause en bas . concentrique . pause en haut, en secondes.</p>
    </div>
  );
}

/** Onglet d'exercice dans Google Sheets : un bloc « variante | RM | Poids | Date ». */
export function SheetGrid() {
  const rows = [
    ['1', '45', '02/02'],
    ['2', '40', '26/01'],
    ['3', '', ''],
    ['4', '37,5', '25/02'],
  ];
  return (
    <div className={styles.sheet} aria-hidden="true">
      <span className={styles.sheetLabel}>Touch and Go</span>
      <div className={styles.sheetGrid}>
        <span className={styles.sheetHead}>RM</span>
        <span className={styles.sheetHead}>Poids</span>
        <span className={styles.sheetHead}>Date</span>
        {rows.flatMap((r) =>
          r.map((cell, j) => (
            <span key={`${r[0] ?? ''}-${String(j)}`} className={styles.sheetCell} data-new={r[0] === '4' && j > 0 ? 'true' : undefined}>
              {cell}
            </span>
          )),
        )}
      </div>
    </div>
  );
}

const OFFLINE: { icon: IconName; label: string }[] = [
  { icon: 'check', label: 'Série validée sans réseau' },
  { icon: 'cloud', label: 'Gardée sur le téléphone' },
  { icon: 'trend', label: 'Envoyée au retour du réseau' },
];

/** Parcours d'une série hors ligne. */
export function OfflineFlow() {
  return (
    <ol className={styles.offline}>
      {OFFLINE.map((s) => (
        <li key={s.label}>
          <Icon name={s.icon} size={20} />
          {s.label}
        </li>
      ))}
    </ol>
  );
}
