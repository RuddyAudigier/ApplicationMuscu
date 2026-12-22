import { sessionKey } from '../../domain/coach';
import { todayIso } from '../../domain/dates';
import type { Id, IsoDate, IsoDateTime } from '../../domain/model';
import { addDays, mondayOf } from '../../domain/planning';
import { DEFAULT_VARIANT } from '../../domain/variants';
import { journalSchema } from '../shared/journal';
import type { MockDb } from './db';
import { demoAppCapture, demoPhotoCapture } from './demoCaptures';
import { withVariantIds } from './seed';

/*
 * Équipe fictive du mode démo, côté coach : dix athlètes aux profils variés (assidu, en retard de
 * commentaires, fin de bloc, débutant, inactif, douleur, stagnation…), 3 à 4 séances par semaine
 * sur six semaines. Tout est relatif à aujourd'hui et tiré d'un générateur à graine : mêmes données
 * à chaque ouverture du même jour, rien de daté en dur.
 */

interface Lift {
  name: string;
  muscles: string[];
  /** Charge de travail de départ (kg) ; 0 = poids du corps (progression en répétitions). */
  base: number;
  step: number;
  reps: number;
  sets: number;
}

interface SessionDef { name: string; lifts: Lift[] }

const L = (name: string, muscles: string[], base: number, step: number, reps: number, sets = 3): Lift =>
  ({ name, muscles, base, step, reps, sets });

const SQUAT = L('Squat', ['Quadriceps', 'Fessiers'], 80, 2.5, 6, 4);
const FRONT = L('Front squat', ['Quadriceps', 'Abdominaux'], 60, 2.5, 6);
const BENCH = L('Développé couché', ['Pectoraux', 'Triceps'], 62.5, 1.25, 8, 4);
const INCLINE = L('Développé incliné haltères', ['Pectoraux', 'Épaules'], 22, 1, 10);
const OHP = L('Développé militaire', ['Épaules', 'Triceps'], 40, 1.25, 8);
const DEADLIFT = L('Soulevé de terre', ['Ischio-jambiers', 'Bas du dos', 'Fessiers'], 110, 2.5, 5);
const RDL = L('Soulevé de terre jambes tendues', ['Ischio-jambiers', 'Fessiers'], 70, 2.5, 8);
const PULLUP = L('Tractions', ['Grand dorsal', 'Biceps'], 0, 0, 7);
const ROW = L('Rowing barre', ['Grand dorsal', 'Trapèzes'], 60, 2.5, 8);
const PULLDOWN = L('Tirage vertical', ['Grand dorsal', 'Biceps'], 55, 2.5, 10);
const DIPS = L('Dips', ['Pectoraux', 'Triceps'], 0, 0, 10);
const LEGPRESS = L('Presse à cuisses', ['Quadriceps', 'Fessiers'], 160, 5, 10);
const LUNGE = L('Fentes bulgares', ['Quadriceps', 'Fessiers'], 16, 1, 10);
const LEGCURL = L('Leg curl', ['Ischio-jambiers'], 40, 2.5, 12);
const HIPTHRUST = L('Hip thrust', ['Fessiers'], 90, 5, 10);
const CURL = L('Curl haltères', ['Biceps'], 12, 1, 12);
const TRICEPS = L('Extension triceps poulie', ['Triceps'], 25, 1.25, 12);
const LATERAL = L('Élévations latérales', ['Épaules'], 8, 1, 15);
const CALF = L('Mollets debout', ['Mollets'], 60, 5, 12);

/** Seconde variante de certains exercices : parfois faite sur la dernière série, un peu plus légère. */
const ALT_VARIANT: Record<string, string> = {
  'Squat': 'Pause 2 s en bas', 'Développé couché': 'Prise serrée', 'Développé militaire': 'Assis', 'Soulevé de terre': 'Sumo',
  'Rowing barre': 'Supination', 'Tractions': 'Prise neutre', 'Tirage vertical': 'Prise serrée', 'Curl haltères': 'Marteau',
  'Presse à cuisses': 'Pieds hauts',
};

type Program = Record<'A' | 'B', SessionDef[]>;

const PROGRAMS = {
  ppl: {
    A: [
      { name: 'Pectoraux · épaules A', lifts: [BENCH, OHP, DIPS, LATERAL] },
      { name: 'Dos · biceps A', lifts: [DEADLIFT, PULLUP, ROW, CURL] },
      { name: 'Jambes A', lifts: [SQUAT, LEGCURL, LUNGE, CALF] },
    ],
    B: [
      { name: 'Pectoraux · épaules B', lifts: [INCLINE, OHP, TRICEPS, LATERAL] },
      { name: 'Dos · biceps B', lifts: [RDL, PULLDOWN, ROW, CURL] },
      { name: 'Jambes B', lifts: [FRONT, LEGPRESS, HIPTHRUST, CALF] },
    ],
  },
  upperLower: {
    A: [
      { name: 'Haut du corps A', lifts: [BENCH, ROW, OHP, PULLUP, CURL] },
      { name: 'Bas du corps A', lifts: [SQUAT, RDL, LEGCURL, CALF] },
    ],
    B: [
      { name: 'Haut du corps B', lifts: [INCLINE, PULLDOWN, DIPS, LATERAL, TRICEPS] },
      { name: 'Bas du corps B', lifts: [DEADLIFT, LEGPRESS, HIPTHRUST, CALF] },
    ],
  },
  fullBody: {
    A: [
      { name: 'Corps entier A1', lifts: [SQUAT, BENCH, ROW, LATERAL] },
      { name: 'Corps entier A2', lifts: [DEADLIFT, OHP, PULLDOWN, CURL] },
    ],
    B: [
      { name: 'Corps entier B1', lifts: [FRONT, INCLINE, PULLUP, TRICEPS] },
      { name: 'Corps entier B2', lifts: [RDL, DIPS, ROW, LUNGE] },
    ],
  },
  force: {
    A: [
      { name: 'Jambes · force', lifts: [SQUAT, LEGPRESS, LEGCURL] },
      { name: 'Pectoraux · force', lifts: [BENCH, ROW, TRICEPS] },
      { name: 'Dos · force', lifts: [DEADLIFT, PULLUP, HIPTHRUST] },
      { name: 'Haut du corps · volume', lifts: [INCLINE, OHP, PULLDOWN, CURL] },
    ],
    B: [
      { name: 'Jambes · volume', lifts: [FRONT, LUNGE, CALF] },
      { name: 'Pectoraux · technique', lifts: [BENCH, DIPS, ROW] },
      { name: 'Dos · technique', lifts: [RDL, PULLDOWN, HIPTHRUST] },
      { name: 'Bras et épaules', lifts: [OHP, LATERAL, CURL, TRICEPS] },
    ],
  },
} satisfies Record<string, Program>;

export interface RosterProfile {
  id: Id;
  name: string;
  email: string;
  program: keyof typeof PROGRAMS;
  /** Jours d'entraînement (0 = lundi). Sans semaine type (`noPlan`), jours tirés au hasard. */
  days: number[];
  noPlan?: boolean;
  /** Bloc en cours : cycle, longueur, jours déjà écoulés (proche de la fin = bilan prêt). */
  current: 'A' | 'B';
  blockLength: number;
  blockDay: number;
  /** Semaines d'historique (débutant : 2). */
  weeks: number;
  /** Probabilité de faire une séance prévue. */
  adherence: number;
  /** Séances prévues manquées cette semaine (les plus récentes avant aujourd'hui). */
  missedThisWeek?: number;
  /** Plus aucune séance depuis N jours. */
  inactiveDays?: number;
  trainedToday?: boolean;
  /** Force relative (multiplie les charges de départ). */
  strength: number;
  /** Sans progression (stagnation). */
  stall?: boolean;
  /** Énergie moyenne /10 et ressentis typiques. */
  energy: number;
  feelings: string[];
  /** Ressenti de la dernière séance (douleur, fatigue…), sur un exercice qui sollicite ces muscles. */
  lastFeeling?: string;
  lastFeelingMuscles?: string[];
  lastEnergy?: number;
  /** Nuits : coucher, lever (heure moyenne). */
  sleep: { bed: number; wake: number };
  /** Le coach a vu les séances de plus de N jours. */
  seenAfterDays: number;
  /** Notes privées du coach. */
  notes?: string;
  /** Lien accepté il y a N jours. */
  linkedDaysAgo: number;
  /** Suivis coupés par l'athlète. */
  noSleep?: boolean;
  noNutrition?: boolean;
  /** A déjà envoyé le bilan de la semaine en cours. */
  checkinSent?: boolean;
  /** Notes de semaine typiques (1–10). */
  mood?: number;
}

const POSITIVE = ['', '', '', 'Bonnes sensations.', 'Charge qui monte bien.', 'Technique propre.', 'Un peu court en fin de série.'];

export const DEMO_ROSTER: RosterProfile[] = [
  {
    id: 'demo-athlete', checkinSent: true, name: 'Léa Martin', email: 'lea.martin@mymuscle.app', program: 'ppl', days: [0, 1, 3, 5],
    current: 'B', blockLength: 21, blockDay: 19, weeks: 6, adherence: 0.95, strength: 0.7, energy: 7,
    feelings: POSITIVE, lastFeeling: 'Légère gêne au genou droit en bas du mouvement.', lastEnergy: 5,
    lastFeelingMuscles: ['Quadriceps'],
    sleep: { bed: 23.2, wake: 7 }, seenAfterDays: 4, notes: 'Objectif : premier meet de force en mars. Genou droit à surveiller.',
    linkedDaysAgo: 60,
  },
  {
    id: 'demo-hugo', checkinSent: true, name: 'Hugo Bernard', email: 'hugo.bernard@mymuscle.app', program: 'upperLower', days: [0, 1, 3, 4],
    current: 'A', blockLength: 28, blockDay: 9, weeks: 6, adherence: 0.92, strength: 1.25, energy: 8,
    feelings: POSITIVE, sleep: { bed: 23, wake: 6.75 }, noSleep: true, seenAfterDays: 2, linkedDaysAgo: 90,
    notes: 'Très régulier. Veut passer 140 au squat avant l’été.',
  },
  {
    id: 'demo-ines', name: 'Inès Petit', email: 'ines.petit@mymuscle.app', program: 'fullBody', days: [0, 2, 4],
    current: 'A', blockLength: 14, blockDay: 5, weeks: 6, adherence: 0.88, missedThisWeek: 1, strength: 0.6, energy: 7,
    feelings: [...POSITIVE, 'Pas eu le temps de finir les accessoires.'], sleep: { bed: 23.5, wake: 7.25 }, seenAfterDays: 9,
    linkedDaysAgo: 45,
  },
  {
    id: 'demo-thomas', checkinSent: true, name: 'Thomas Dubois', email: 'thomas.dubois@mymuscle.app', program: 'ppl', days: [0, 2, 4],
    current: 'B', blockLength: 21, blockDay: 8, weeks: 6, adherence: 0.85, strength: 1, energy: 5,
    feelings: ['Fatigué.', 'Dur aujourd’hui.', '', 'Épaule qui tire un peu.'],
    lastFeeling: 'Douleur à l’épaule gauche, j’ai arrêté la dernière série.', lastEnergy: 3,
    lastFeelingMuscles: ['Épaules', 'Pectoraux', 'Grand dorsal'], missedThisWeek: 1,
    sleep: { bed: 0.5, wake: 6.5 }, seenAfterDays: 3, notes: 'Boulot de nuit une semaine sur deux : adapter le volume.',
    linkedDaysAgo: 120,
  },
  {
    id: 'demo-camille', checkinSent: true, name: 'Camille Roux', email: 'camille.roux@mymuscle.app', program: 'force', days: [0, 1, 3, 5],
    current: 'A', blockLength: 28, blockDay: 26, weeks: 6, adherence: 0.97, strength: 0.85, energy: 8,
    feelings: [...POSITIVE, 'RPE plus bas que prévu.', 'Gros PR, très contente.'], sleep: { bed: 22.75, wake: 6.5 },
    seenAfterDays: 12, notes: 'Prépa championnat régional (avril). Catégorie -63 kg.', linkedDaysAgo: 200,
  },
  {
    id: 'demo-nathan', checkinSent: true, name: 'Nathan Moreau', email: 'nathan.moreau@mymuscle.app', program: 'fullBody', days: [0, 2, 4],
    current: 'A', blockLength: 21, blockDay: 11, weeks: 2, adherence: 1, strength: 0.55, energy: 8,
    feelings: ['Je découvre, j’adore.', 'Courbatures des jours précédents.', '', 'Pas sûr de ma technique au squat.'],
    sleep: { bed: 23.75, wake: 7.5 }, noSleep: true, seenAfterDays: 99, linkedDaysAgo: 12,
  },
  {
    id: 'demo-sarah', name: 'Sarah Lefèvre', email: 'sarah.lefevre@mymuscle.app', program: 'upperLower', days: [0, 1, 3, 4],
    current: 'B', blockLength: 21, blockDay: 14, weeks: 6, adherence: 0.9, inactiveDays: 12, strength: 0.65, energy: 6,
    feelings: POSITIVE, sleep: { bed: 23.25, wake: 7 }, seenAfterDays: 0, notes: 'Partiels en décembre, reprise prévue en janvier.',
    linkedDaysAgo: 80,
  },
  {
    id: 'demo-lucas', name: 'Lucas Girard', email: 'lucas.girard@mymuscle.app', program: 'upperLower', days: [0, 1, 3, 4],
    current: 'A', blockLength: 28, blockDay: 15, weeks: 10, adherence: 0.9, stall: true, strength: 1.1, energy: 6,
    feelings: ['Ça bloque toujours à la même charge.', 'Pas de jus.', '', 'Mal dormi.'], sleep: { bed: 1, wake: 6.75 },
    seenAfterDays: 2, notes: 'Stagne depuis 2 blocs : revoir le volume et le sommeil.', linkedDaysAgo: 150,
  },
  {
    id: 'demo-manon', checkinSent: true, name: 'Manon Garnier', email: 'manon.garnier@mymuscle.app', program: 'ppl', days: [1, 3, 5],
    current: 'A', blockLength: 14, blockDay: 3, weeks: 6, adherence: 0.9, trainedToday: true, strength: 0.6, energy: 7,
    feelings: POSITIVE, sleep: { bed: 23, wake: 7.5 }, seenAfterDays: 1, linkedDaysAgo: 30,
  },
  {
    id: 'demo-yanis', name: 'Yanis Faure', email: 'yanis.faure@mymuscle.app', program: 'fullBody', days: [], noPlan: true,
    current: 'B', blockLength: 21, blockDay: 6, weeks: 6, adherence: 0.8, strength: 0.95, energy: 7,
    feelings: [...POSITIVE, 'Séance à la salle de l’hôtel, matériel limité.'], sleep: { bed: 23.5, wake: 7 }, noNutrition: true,
    seenAfterDays: 5, notes: 'Déplacements pro fréquents : pas de semaine type.', linkedDaysAgo: 70,
  },
];

const CHECKIN_POOL = {
  why: ['Bonne régularité, j’ai fait toutes mes séances.', 'Semaine chargée au boulot, dur de trouver le temps.',
    'Bonnes sensations sur les charges lourdes.', 'Fatigue accumulée, sommeil moyen.', 'Moral au top, les charges montent.'],
  obstacle: ['Aller à la salle après une grosse journée.', 'Ne pas sauter la séance jambes.', '', 'Gérer le stress des examens.'],
  victory: ['PR au squat !', 'J’ai tenu mes 3 séances malgré le boulot.', 'Meilleure technique au soulevé de terre.',
    'Plus d’énergie le matin.', 'Première traction stricte.'],
  goals: ['1. Faire mes 4 séances\n2. Dormir 7 h minimum\n3. Boire 2 L d’eau par jour',
    '1. Garder la technique au squat\n2. Manger plus de protéines\n3. Me coucher avant minuit',
    '1. Tenir le planning\n2. Noter tous mes ressentis\n3. Faire les étirements après la séance'],
  helps: ['Les retours sur la technique.', 'Avoir un programme clair chaque semaine.', 'Les vocaux après les séances.',
    'Savoir que quelqu’un suit mes séances.'],
  adjust: ['Un peu plus de travail des bras.', 'Rien pour l’instant, ça me va.', 'Adapter le volume les semaines de nuit.',
    'Plus de conseils nutrition.'],
  improve: ['Rien à redire, merci !', 'Des retours un peu plus rapides le week-end.', 'Plus de vidéos de démonstration.', 'Continue comme ça.'],
  question: ['', '', 'Comment bien respirer au squat ?', 'Créatine : utile ou pas ?'],
  visio: ['', 'Parler de la compétition.', '', 'Revoir mon planning de janvier.'],
};

export interface RosterCheckin { week: IsoDate; submittedAt: string; answers: Record<string, unknown> }

/** Bilans de la semaine envoyés par un athlète : les 3 semaines passées (si actif) et celle en cours selon le profil. */
export function rosterCheckins(p: RosterProfile, today: IsoDate): RosterCheckin[] {
  const random = rng(`${p.id}|${today}|bilans`);
  const pick = (xs: readonly string[]): string => xs[Math.floor(random() * xs.length)] ?? '';
  const monday = mondayOf(today);
  const weeks = [-3, -2, -1, 0].map((w) => addDays(monday, 7 * w))
    .filter((w) => daysBetween(w, today) < p.weeks * 7)
    .filter((w) => p.inactiveDays === undefined || daysBetween(addDays(w, 6), today) >= p.inactiveDays)
    .filter((w) => w !== monday || p.checkinSent);
  return weeks.map((week) => {
    const base = p.mood ?? Math.round(p.energy);
    const score = Math.max(2, Math.min(10, base + Math.round((random() - 0.5) * 3)));
    const sentOn = week === monday ? addDays(today, -Math.floor(random() * 2)) : addDays(week, 6);
    return {
      week,
      submittedAt: `${sentOn}T${String(19 + Math.floor(random() * 3))}:${String(10 + Math.floor(random() * 40))}:00.000Z`,
      answers: {
        score, why: pick(CHECKIN_POOL.why), obstacle: pick(CHECKIN_POOL.obstacle),
        nutrition: random() < 0.7, victory: pick(CHECKIN_POOL.victory),
        needs: [...new Set([pick(['Plus de structure', 'Plus de motivation', 'Plus de repos', 'Plus de confiance']),
          pick(['Plus de clarté', 'Plus de soutien', 'Plus de flexibilité'])])],
        needsOther: '', goals: pick(CHECKIN_POOL.goals), visio: pick(CHECKIN_POOL.visio), question: pick(CHECKIN_POOL.question),
        helps: pick(CHECKIN_POOL.helps), adjust: pick(CHECKIN_POOL.adjust), improve: pick(CHECKIN_POOL.improve),
        share: pick(['yes', 'yes_name', 'no']), finalWord: pick(['Merci coach !', 'À la semaine prochaine.', '', 'On lâche rien 💪']),
      },
    };
  });
}

/** Captures nutrition des deux dernières semaines : le plus souvent le total du jour, parfois des photos de repas, des jours vides. */
function rosterCaptures(p: RosterProfile, today: IsoDate, genId: (prefix: string) => Id): NonNullable<MockDb['captures']> {
  if (p.noNutrition) return [];
  const random = rng(`${p.id}|${today}|nutrition`);
  const pct = (base: number): number => Math.round(base + random() * 30);
  const target = Math.round((1500 + p.strength * 900) / 10) * 10;
  const out: NonNullable<MockDb['captures']> = [];
  for (let i = 13; i >= Math.max(0, p.inactiveDays ?? 0); i -= 1) {
    const day = addDays(today, -i);
    const images = i === 0
      ? [demoAppCapture('Petit-déj.', Math.round(target * 0.024) * 10, pct(20), pct(20), pct(15)), demoPhotoCapture('Déjeuner')]
      : random() < 0.15
        ? []
        : [
            demoAppCapture('Total du jour', Math.round((target * (0.88 + random() * 0.22)) / 10) * 10, pct(70), pct(65), pct(60)),
            ...(['Petit-déj.', 'Déjeuner', 'Dîner', 'Collation'].filter(() => random() < 0.3).map(demoPhotoCapture)),
          ];
    images.forEach((image, k) => {
      out.push({ id: genId('capture'), day, createdAt: `${day}T${String(7 + k * 4).padStart(2, '0')}:10:00.000Z`, image });
    });
  }
  return out;
}

const FEEDBACK_POOL = [
  'Belle séance, charges solides. On garde la même progression la semaine prochaine.',
  'Bien joué sur le premier exercice. Attention au tempo sur la dernière série, prends 2 secondes à la descente.',
  'Séance propre. Ton énergie était basse : dors un peu plus avant la prochaine séance lourde.',
  'Top ! Le PR est mérité. On ajoute 2,5 kg la semaine prochaine si le RPE reste à 8.',
  'Bonne régularité. Les accessoires étaient un peu courts, garde 90 s de repos.',
];

/** Retours déjà envoyés par le coach : sur environ une séance vue sur deux. */
export function rosterFeedback(p: RosterProfile, today: IsoDate): { sessionKey: string; text: string; daysAgo: number }[] {
  const random = rng(`${p.id}|${today}|retours`);
  return schedule(p, today)
    .filter((s) => daysBetween(s.date, today) > p.seenAfterDays && random() < 0.5)
    .map((s) => ({
      sessionKey: sessionKey(s.date, s.session.name),
      text: FEEDBACK_POOL[Math.floor(random() * FEEDBACK_POOL.length)] ?? '',
      daysAgo: Math.max(0, daysBetween(s.date, today) - 1),
    }));
}

/** Invitations envoyées par le coach démo, encore sans réponse. */
export const DEMO_PENDING = [
  { email: 'jules.mercier@gmail.com', daysAgo: 2 },
  { email: 'chloe.bonnet@outlook.fr', daysAgo: 9 },
];

/** Générateur pseudo-aléatoire à graine (mulberry32) : mêmes tirages pour un même athlète et un même jour. */
function rng(seed: string): () => number {
  let h = 1779033703;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const daysBetween = (from: IsoDate, to: IsoDate): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

const weekday = (date: IsoDate): number => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

const roundTo = (v: number, step: number): number => Math.round(v / step) * step;

interface Planned { date: IsoDate; cycle: 'A' | 'B'; session: SessionDef }

/** Séances faites par l'athlète, dans l'ordre chronologique. */
function schedule(p: RosterProfile, today: IsoDate): Planned[] {
  const random = rng(`${p.id}|${today}|jours`);
  const program = PROGRAMS[p.program];
  const startedOn = addDays(today, -p.blockDay);
  const other = p.current === 'A' ? 'B' : 'A';
  const cycleAt = (date: IsoDate): 'A' | 'B' => {
    if (date >= startedOn) return p.current;
    const back = Math.floor((daysBetween(date, startedOn) - 1) / p.blockLength) + 1;
    return back % 2 === 1 ? other : p.current;
  };
  const monday = mondayOf(today);
  const first = addDays(monday, -7 * (p.weeks - 1));
  const out: Planned[] = [];
  const rotation = { A: 0, B: 0 };
  for (let w = p.weeks - 1; w >= 0; w -= 1) {
    const weekStart = addDays(monday, -7 * w);
    // Sans semaine type : 3 jours tirés au hasard dans la semaine.
    const days = p.noPlan
      ? [0, 1, 2, 3, 4, 5, 6].sort(() => random() - 0.5).slice(0, 3).sort((a, b) => a - b)
      : p.days;
    const thisWeek = days.map((d) => addDays(weekStart, d)).filter((d) => d < today);
    const forcedMiss = w === 0 ? thisWeek.slice(thisWeek.length - (p.missedThisWeek ?? 0)) : [];
    for (const date of thisWeek) {
      if (date < first || forcedMiss.includes(date)) continue;
      if (p.inactiveDays !== undefined && daysBetween(date, today) < p.inactiveDays) continue;
      // Semaine en cours : seules les séances manquées du profil (pas de hasard).
      if (random() > p.adherence && w > 0) continue;
      const cycle = cycleAt(date);
      const sessions = program[cycle];
      const index = p.noPlan ? rotation[cycle]++ % sessions.length : p.days.indexOf(weekday(date)) % sessions.length;
      const session = sessions[index];
      if (session) out.push({ date, cycle, session });
    }
  }
  if (p.trainedToday) {
    const cycle = cycleAt(today);
    const index = Math.max(0, p.days.indexOf(weekday(today)));
    const session = program[cycle][index % program[cycle].length];
    if (session) out.push({ date: today, cycle, session });
  }
  return out;
}

/** Clés des séances que le coach a déjà vues (les plus anciennes, selon le profil). */
export function rosterSeen(p: RosterProfile, today: IsoDate): string[] {
  const monday = mondayOf(today);
  return [
    ...schedule(p, today)
      .filter((s) => daysBetween(s.date, today) > p.seenAfterDays)
      .map((s) => sessionKey(s.date, s.session.name)),
    // Bilans des semaines passées : déjà lus ; celui de la semaine en cours : nouveau.
    ...rosterCheckins(p, today).filter((c) => c.week !== monday).map((c) => `bilan|${c.week}`),
  ];
}

const hour = (h: number): string => {
  const total = ((Math.round(h * 60) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/** Base locale d'un athlète de l'équipe démo : programme, semaine type, cycle, séries, journal, sommeil. */
export function buildRosterSeed(p: RosterProfile) {
  return (genId: (prefix: string) => Id, createdAt: IsoDateTime): MockDb => {
    const today = todayIso(new Date(createdAt));
    const random = rng(`${p.id}|${today}|séries`);
    const program = PROGRAMS[p.program];
    const lifts = [...new Map([...program.A, ...program.B].flatMap((s) => s.lifts).map((l) => [l.name, l])).values()];
    const exercises = lifts.map((l) => {
      const id = genId('exercise');
      return {
        id, name: l.name, description: '', muscleGroups: l.muscles,
        variants: withVariantIds([
          { name: DEFAULT_VARIANT, isDefault: true },
          ...(ALT_VARIANT[l.name] ? [{ name: ALT_VARIANT[l.name] ?? '', isDefault: false }] : []),
        ], id, genId), isCustom: true, createdAt,
      };
    });
    const exerciseOf = (name: string) => exercises.find((e) => e.name === name);
    const sessions = (['A', 'B'] as const).flatMap((cycle) =>
      program[cycle].map((s) => ({ id: genId('session'), name: s.name, createdAt, cycle, def: s })));
    const sessionOf = (name: string) => sessions.find((s) => s.name === name);

    const performances: Record<string, unknown>[] = [];
    const logs: unknown[] = [];
    /** Progression : nombre de fois où chaque exercice a déjà été fait. */
    const done = new Map<string, number>();
    const planned = schedule(p, today);
    planned.forEach(({ date, cycle, session }, k) => {
      const last = k === planned.length - 1;
      const hourStart = 17 + Math.floor(random() * 4);
      let minute = 0;
      session.lifts.forEach((l) => {
        const n = done.get(l.name) ?? 0;
        done.set(l.name, n + 1);
        const exercise = exerciseOf(l.name);
        const gain = p.stall ? Math.min(n, 2) : n * (0.55 + random() * 0.3);
        const bodyweight = l.base === 0;
        const weight = bodyweight ? 0 : roundTo(l.base * p.strength + l.step * gain, l.step || 1);
        const reps = bodyweight ? Math.max(3, Math.round(l.reps * p.strength + gain / 2)) : l.reps;
        for (let s = 1; s <= l.sets; s += 1) {
          minute += 3;
          const alt = s === l.sets && l.sets >= 3 && random() < 0.5 ? exercise?.variants[1] : undefined;
          const fatigue = !p.stall && s === l.sets && random() < 0.5 ? 1 : 0;
          performances.push({
            id: genId('perf'), exercise_id: exercise?.id ?? '', exercise_name: l.name, session_name: session.name,
            reps: Math.max(1, reps - fatigue - (!p.stall && s > 2 && random() < 0.3 ? 1 : 0)),
            weight: alt ? roundTo(weight * 0.9, l.step || 1) : weight, rpe: Math.min(10, 7 + Math.floor((s / l.sets) * 2) + (random() < 0.25 ? 1 : 0)),
            variant_id: (alt ?? exercise?.variants[0])?.id ?? null, variant_name: alt?.name ?? DEFAULT_VARIANT, series_number: s,
            performance_date: date,
            created_at: `${date}T${String(hourStart - 1).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}:00.000Z`,
          });
        }
      });
      const feeling = (): string => p.feelings[Math.floor(random() * p.feelings.length)] ?? '';
      const painAt = Math.max(0, session.lifts.findIndex((l) => l.muscles.some((m) => p.lastFeelingMuscles?.includes(m))));
      logs.push({
        id: genId('log'), date, sessionId: sessionOf(session.name)?.id ?? null, sessionName: session.name, cycle,
        mood: last && p.lastFeeling ? 'Grosse journée, un peu à plat.' : (random() < 0.6 ? 'En forme.' : feeling() || 'Correct.'),
        exercises: session.lifts.map((l, i) => {
          const lastFirst = last && i === painAt;
          const energy = lastFirst && p.lastEnergy !== undefined
            ? p.lastEnergy
            : Math.max(1, Math.min(10, Math.round(p.energy + (random() - 0.5) * 3)));
          return {
            exerciseId: exerciseOf(l.name)?.id ?? '', name: l.name, energy,
            note: lastFirst && p.lastFeeling ? p.lastFeeling : (random() < 0.3 ? feeling() : ''),
            warmupSets: [],
          };
        }),
        warmupDone: [],
      });
    });

    const sleep: Record<IsoDate, { bed: string; wake: string }> = {};
    for (let i = 0; i < 21; i += 1) {
      const wake = addDays(today, -i);
      if (random() < 0.12) continue; // nuit non saisie
      sleep[wake] = { bed: hour(p.sleep.bed + (random() - 0.5) * 1.2), wake: hour(p.sleep.wake + (random() - 0.5) * 0.8) };
    }

    const startedOn = addDays(today, -p.blockDay);
    const planDays = (cycle: 'A' | 'B') => [0, 1, 2, 3, 4, 5, 6].map((d) => {
      const index = p.days.indexOf(d);
      if (index < 0) return null;
      const def = program[cycle][index % program[cycle].length];
      return def ? sessionOf(def.name)?.id ?? null : null;
    });

    return {
      version: 2,
      createdAt,
      updatedAt: createdAt,
      exercises,
      sessions: sessions.map(({ id, name, cycle }) => ({ id, name, createdAt, cycle })),
      sessionExercises: sessions.flatMap((s) => s.def.lifts.map((l) => ({
        sessionId: s.id, exerciseId: exerciseOf(l.name)?.id ?? '', seriesCount: l.sets,
      }))),
      performances,
      coachNotesByExerciseId: {},
      generalAdvice: null,
      cycleState: { current: p.current, startedOn, lengthDays: p.blockLength, extraDays: 0 },
      weekPlan: p.noPlan ? null : { days: { A: planDays('A'), B: planDays('B') }, overrides: [] },
      checkins: rosterCheckins(p, today),
      captures: rosterCaptures(p, today, genId),
      journal: journalSchema.parse({
        logs, blockNotes: {}, warmups: { catalog: [], bySession: {}, routines: {} },
        setups: {}, coachNotes: {}, supersets: {}, sleep: p.noSleep ? {} : sleep, naps: {},
        tracking: { sleep: !p.noSleep, nutrition: !p.noNutrition },
      }),
    };
  };
}
