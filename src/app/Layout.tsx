import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router';
import { useCoachLinks, useCoachRole, useOfflineQueueSync, useTracking } from '../data/queries';
import { useReminderSync } from '../features/settings';
import { useAndroidBackButton } from '../platform/backButton';
import { handleScreenBack } from '../platform/screenBack';
import { useReminderTap } from '../platform/notifications';
import { BottomNav, inTab, type NavItem, useSwipe } from '../ui';
import { closeTopSheet } from '../ui/Sheet';
import styles from './Layout.module.css';

const SLEEP_TAB = '/sommeil';

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Accueil', icon: 'home' },
  { to: '/program', label: 'Programme', icon: 'dumbbell' },
  { to: '/records', label: 'Records', icon: 'trend' },
  { to: '/exercises', label: 'Exercices', icon: 'list' },
  { to: SLEEP_TAB, label: 'Sommeil', icon: 'cloud' },
];

/** Onglet ajouté pour un compte coach (rôle activé ou athlète suivi) ; absent pour un simple athlète. */
const COACH_ITEM: NavItem = { to: '/coach', label: 'Coach', icon: 'team' };

/** Écrans qu'un onglet ne doit pas rouvrir plus tard (formulaire de saisie). */
const NO_RESUME = ['/records/add'];

function useNavItems(): NavItem[] {
  const role = useCoachRole();
  const links = useCoachLinks();
  const coach = role.data === true || (links.data?.asCoach.some((l) => l.status === 'active') ?? false);
  // Onglet Sommeil absent si l'athlète a coupé ce suivi (Réglages, Suivis).
  const { sleep } = useTracking();
  return useMemo(() => {
    const items = sleep ? NAV_ITEMS : NAV_ITEMS.filter((i) => i.to !== SLEEP_TAB);
    return coach ? [...items, COACH_ITEM] : items;
  }, [coach, sleep]);
}

/** Écrans plein écran (séance, compte rendu, tutoriel) : pas de navigation. */
const NAV_HIDDEN = ['/workout', '/report', '/bienvenue'];

/** Retour Android : la modale ouverte se ferme d'abord, puis l'écran peut le garder (étape précédente). */
const interceptBack = (): boolean => closeTopSheet() || handleScreenBack();

/** Réserve sous le contenu pour la pilule flottante (hauteur + marge + safe-area). */
const NAV_CLEARANCE =
  'calc(var(--bottom-nav-height) + var(--bottom-nav-gap) * 2 + var(--safe-bottom))';

/** Gabarit commun aux écrans : barre de navigation, rappels, file hors ligne, retour Android et glisser entre onglets. */
export function Layout() {
  const { pathname, search } = useLocation();
  const items = useNavItems();
  const navigate = useNavigate();
  // Chaque navigation repart en haut de page.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const goBack = useCallback((delta: number) => {
    void navigate(delta);
  }, [navigate]);
  // Rappels locaux : reprogrammés quand les données ou les préférences changent ; un tap ouvre l'accueil.
  useReminderSync();
  const openHome = useCallback(() => {
    void navigate('/');
  }, [navigate]);
  useReminderTap(openHome);
  // Rejoue la file hors-ligne au montage et à chaque retour en ligne.
  useOfflineQueueSync();
  // Bouton retour Android (sans effet hors application native).
  // Une modale ouverte se ferme d'abord ; sinon retour. Sur /workout, revenir est sans perte
  // (séance persistée, l'accueil propose « Reprendre »).
  useAndroidBackButton(goBack, interceptBack);
  const showNav = !NAV_HIDDEN.includes(pathname);
  // Mémoire par onglet : dernier écran visité, rouvert au prochain tap sur l'onglet.
  const [resume, setResume] = useState<Record<string, string>>({});
  const owner = items.find((item) => item.to !== '/' && inTab(pathname, item.to));
  const here = pathname + search;
  if (owner && !NO_RESUME.includes(pathname) && resume[owner.to] !== here) {
    setResume({ ...resume, [owner.to]: here });
  }
  const navItems = useMemo(() => items.map((item) => ({ ...item, resume: resume[item.to] })), [items, resume]);
  // Glisser entre les onglets (gauche → suivant, droite → précédent) ; ailleurs, sans effet.
  const tab = items.findIndex((item) =>
    item.to === '/records'
      ? pathname !== '/records/add' && (matchPath('/records', pathname) !== null || matchPath('/records/:exerciseId', pathname) !== null)
      : matchPath({ path: item.to, end: true }, pathname) !== null,
  );
  const goTab = (delta: number) => {
    const target = items[tab + delta];
    if (target) void navigate(target.to);
  };
  useSwipe({
    enabled: tab >= 0,
    onSwipeLeft: () => { goTab(1); },
    onSwipeRight: () => { goTab(-1); },
  });
  // Transition entre onglets : glissement dans le sens de la navigation (rien hors onglets).
  const [nav, setNav] = useState<{ tab: number; slide: 'next' | 'prev' | undefined }>({ tab, slide: undefined });
  if (nav.tab !== tab) {
    setNav({ tab, slide: tab >= 0 && nav.tab >= 0 ? (tab > nav.tab ? 'next' : 'prev') : undefined });
  }
  const slide = nav.tab === tab ? nav.slide : undefined;
  return (
    <>
      <main style={showNav ? { paddingBottom: NAV_CLEARANCE } : undefined}>
        <div key={tab >= 0 ? `tab-${String(tab)}` : pathname} className={styles.page} data-slide={slide}>
          <Outlet />
        </div>
      </main>
      {showNav && <BottomNav items={navItems} />}
    </>
  );
}
