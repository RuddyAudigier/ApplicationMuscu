import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useSession } from '@/features/auth';
import { buttonClasses, Icon, type IconName } from '@/ui';
import { DocsLayout } from './DocsLayout';
import {
  CycleTimeline,
  OfflineFlow,
  PauseDiagram,
  PrKinds,
  RecordsMini,
  SerieCard,
  SessionFlow,
  SheetGrid,
  TempoDiagram,
} from './DocsVisuals';
import styles from './Docs.module.css';

const TOC = [
  { id: 'demarrer', label: 'Démarrer' },
  { id: 'methode', label: 'Méthode' },
  { id: 'seance', label: 'Séance' },
  { id: 'records', label: 'Records' },
  { id: 'variantes', label: 'Variantes' },
  { id: 'bilans', label: 'Bilans' },
  { id: 'sheets', label: 'Google Sheets' },
  { id: 'hors-ligne', label: 'Hors-ligne' },
  { id: 'compte', label: 'Compte' },
];

const START: { icon: IconName; title: string; text: string }[] = [
  { icon: 'play', title: 'Suis le tutoriel', text: 'À la première ouverture : la méthode en 3 écrans, puis ton cycle (durée, A ou B). À revoir dans Réglages.' },
  { icon: 'list', title: 'Ajoute tes exercices', text: 'Coche-les dans la base (55 exercices, variantes comprises) ou crée les tiens. Chaque variante a ses propres records.' },
  { icon: 'dumbbell', title: 'Construis tes séances', text: 'Dans Programme, onglets A et B : exercices dans l’ordre, séries prévues, échauffement, supersets, semaine type.' },
  { icon: 'sliders', title: 'Lance la séance', text: 'Choisis ta tentative de PR, valide chaque série, termine : le compte rendu est prêt.' },
];

const PRINCIPLES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'dumbbell', title: 'Mêmes muscles, autres mouvements', text: 'A et B travaillent les mêmes muscles avec des exercices ou variantes différents : articulations ménagées, motivation intacte.' },
  { icon: 'table', title: 'Tentative choisie avant la série', text: 'Le tableau 1 à 30 reps montre le record de chaque case : vise « battre 6 × 92,5 kg » ou « remplir la case 8 ».' },
  { icon: 'sliders', title: 'Séries modulables', text: 'Le programme donne une fourchette : ajoute, retire, ou arrête l’exercice à N séries selon la forme du jour.' },
];

const REVIEWS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'share', title: 'Compte rendu', text: 'PR, séries, énergie et ressentis par exercice. Image récap ou PDF à envoyer au coach.' },
  { icon: 'chart', title: 'Bilan du bloc', text: 'Séances faites, PR, énergie moyenne, comparés au bloc précédent du même cycle.' },
  { icon: 'cloud', title: 'Sommeil', text: 'Nuits et siestes, régularité, 14 dernières nuits en barres et bilan de la semaine. À couper dans Réglages, Suivis.' },
  { icon: 'image', title: 'Nutrition', text: 'Captures d’appli ou photos de repas, jour par jour, plusieurs par jour ; ton coach les voit.' },
];

const PRIVACY: { icon: IconName; title: string; text: string }[] = [
  { icon: 'lock', title: 'Données privées', text: 'Chaque compte ne voit que ses séances, records et bilans : la base le vérifie à chaque requête.' },
  { icon: 'logout', title: 'Déconnexion propre', text: 'Se déconnecter efface du téléphone la séance en cours et les réglages liés au compte.' },
  { icon: 'mail', title: 'Mot de passe oublié', text: 'Un code à 6 chiffres arrive par e-mail : saisis-le dans l’app avec ton nouveau mot de passe.' },
];

/** Section du guide : numéro, titre, accroche et contenu. */
function DocSection({ id, index, title, lead, children }: { id: string; index: number; title: string; lead: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={styles.section}>
      <p className={styles.sectionIndex}>{String(index).padStart(2, '0')}</p>
      <h2 id={`${id}-title`} className={styles.sectionTitle}>{title}</h2>
      <p className={styles.sectionLead}>{lead}</p>
      {children}
    </section>
  );
}

/** Grille de cartes icône + titre + texte. */
function Cards({ items, numbered = false }: { items: { icon: IconName; title: string; text: string }[]; numbered?: boolean }) {
  return (
    <ul className={styles.cards}>
      {items.map((c, i) => (
        <li key={c.title} className={styles.cardItem}>
          <span className={styles.cardIcon} aria-hidden="true">
            {numbered ? <strong>{i + 1}</strong> : <Icon name={c.icon} size={22} />}
          </span>
          <h3 className={styles.cardTitle}>{c.title}</h3>
          <p className={styles.cardText}>{c.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** Guide visuel de l'application (équivalent du README), public : lisible avant inscription. */
export function DocsScreen() {
  const { status } = useSession();
  const signedIn = status === 'signedIn';

  return (
    <DocsLayout
      kicker="Guide"
      title={<>Tout MyMuscle en <em>un coup d’œil</em>.</>}
      lead={
        <>
          Une application de musculation pour la méthode fontesque : cycles A/B, tentatives de PR choisies avant la série,
          bilans pour ton coach.
        </>
      }
      fallback={signedIn ? '/' : '/connexion'}
      action={
        !signedIn && (
          <Link to="/inscription" className={styles.cta}>
            S’inscrire
          </Link>
        )
      }
      heroExtra={
        <div className={styles.stats}>
          <span><strong>2</strong> cycles</span>
          <span><strong>1–30</strong> reps suivies</span>
          <span><strong>6</strong> types de séries</span>
        </div>
      }
    >
      <nav aria-label="Sommaire" className={styles.toc}>
        {TOC.map((t) => (
          <a key={t.id} href={`#${t.id}`} className={styles.tocLink}>
            {t.label}
          </a>
        ))}
      </nav>

      <main className={styles.main}>
        <DocSection id="demarrer" index={1} title="Démarrer en 4 étapes" lead="Un compte neuf s’ouvre sur un tutoriel de 2 minutes : la méthode, ton cycle et tes exercices. Restent tes séances A et B.">
          <Cards items={START} numbered />
        </DocSection>

        <DocSection id="methode" index={2} title="La méthode fontesque" lead="Deux cycles qui alternent par blocs, et des records qu’on choisit d’attaquer.">
          <CycleTimeline />
          <Cards items={PRINCIPLES} />
        </DocSection>

        <DocSection id="seance" index={3} title="Une séance" lead="Exercice par exercice, avec − / + pour la charge (0,5 kg) et les reps, l’énergie et le ressenti.">
          <SessionFlow />
          <SerieCard />
          <ul className={styles.bullets}>
            <li>Changer les reps cale la charge sur le record de cette case (+0,5 kg) si le champ est vide.</li>
            <li>
              Case vide : la cible s’appuie sur le record voisin, rappelé entre parenthèses (« Cible : PR dès 6 × 22 kg
              (record 5 × 22 kg) »). Même règle que la pastille PR.
            </li>
            <li>Record battu à l’instant : le téléphone vibre et la pastille s’anime.</li>
            <li>
              Réglage et remarques du coach : d’abord ce qui vaut pour toutes les variantes, puis ce qui est propre à la
              variante en cours, marqué de son nom.
            </li>
            <li>Une variante choisie suit sur les séries suivantes, sauf changement.</li>
            <li>Séries de chauffe à part : jamais comparées aux records.</li>
            <li>Fermer l’appli ne perd pas la séance en cours.</li>
          </ul>
        </DocSection>

        <DocSection id="records" index={4} title="Les règles de PR" lead="Un PR, c’est plus de charge à reps égales, ou plus de reps à charge égale. Même exercice, même variante.">
          <div className={styles.split}>
            <RecordsMini />
            <p className={styles.note}>
              <Icon name="info" size={18} />
              Le tableau garde la meilleure charge par nombre de reps. Une case battue par un record plus lourd avec plus de reps
              reste vide : « à conquérir ». Point citron = PR de la semaine.
            </p>
          </div>
          <PrKinds />
        </DocSection>

        <DocSection id="variantes" index={5} title="Nommer les variantes" lead="Une convention unique pour que les records et l’export restent lisibles.">
          <div className={styles.variants}>
            <PauseDiagram />
            <TempoDiagram />
          </div>
        </DocSection>

        <DocSection id="bilans" index={6} title="Bilans et coach" lead="Tout ce qu’il faut pour faire le point, seul ou avec ton coach.">
          <Cards items={REVIEWS} />
        </DocSection>

        <DocSection id="sheets" index={7} title="Export Google Sheets" lead="Tes records remplissent toujours le même Sheet, à chaque fin de séance. Un record battu y est retiré, comme dans « Mes records ».">
          <div className={styles.split}>
            <SheetGrid />
            <ol className={styles.steps}>
              <li>Dans ton Sheet : Extensions › Apps Script, colle le script fourni.</li>
              <li>Déployer › Application Web (exécuter en tant que toi, accès : tout le monde).</li>
              <li>Réglages › Google Sheets : colle l’URL /exec une fois.</li>
              <li>Script mis à jour ? Gérer les déploiements › Nouvelle version : l’URL ne change pas.</li>
            </ol>
          </div>
        </DocSection>

        <DocSection id="hors-ligne" index={8} title="Hors-ligne" lead="Pas de réseau à la salle ? La séance continue normalement.">
          <OfflineFlow />
        </DocSection>

        <DocSection id="compte" index={9} title="Ton compte" lead="Chaque athlète a son espace : programme, records et bilans ne sont partagés avec personne.">
          <Cards items={PRIVACY} />
        </DocSection>
      </main>

      <footer className={styles.footer}>
        <p className={styles.footerTitle}>Prêt pour la prochaine séance ?</p>
        <Link to={signedIn ? '/' : '/inscription'} className={buttonClasses('accent', 'lg', true)}>
          {signedIn ? 'Retour à l’accueil' : 'Créer mon compte'}
        </Link>
      </footer>
    </DocsLayout>
  );
}
