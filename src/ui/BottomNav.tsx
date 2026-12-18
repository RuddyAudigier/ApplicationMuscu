import { useEffect, useState, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router';
import styles from './BottomNav.module.css';
import { cx } from './cx';
import { Icon, type IconName } from './Icon';

export interface NavItem {
  to: string;
  /** Nom accessible (la navigation n'affiche que l'icône). */
  label: string;
  icon: IconName;
  /** Dernier écran visité dans cet onglet : un tap depuis un autre onglet y ramène. */
  resume?: string;
}

export interface BottomNavProps {
  items: NavItem[];
}

/** L'onglet contient cette adresse (accueil : adresse exacte). */
export const inTab = (pathname: string, to: string): boolean =>
  to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

/** Champs qui n'ouvrent pas le clavier (sélecteurs natifs, cases, boutons). */
const NO_KEYBOARD = new Set([
  'button', 'checkbox', 'color', 'date', 'datetime-local', 'file', 'hidden', 'image', 'month', 'radio', 'range', 'reset',
  'submit', 'time', 'week',
]);

const opensKeyboard = (el: EventTarget | null): boolean =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && !NO_KEYBOARD.has(el.type)) ||
  (el instanceof HTMLElement && el.isContentEditable);

/**
 * Clavier ouvert sur un écran tactile : un champ de saisie a le focus et la zone visible a rétréci.
 * La pilule s'efface alors pour ne pas masquer le champ ; elle revient dès que le clavier se ferme.
 */
function useKeyboardOpen(): boolean {
  const [typing, setTyping] = useState(false);
  const [shrunk, setShrunk] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function' || !window.matchMedia('(pointer: coarse)').matches) return;
    const viewport = window.visualViewport;
    const height = () => viewport?.height ?? window.innerHeight;
    let width = window.innerWidth;
    let base = height();
    const measure = () => {
      // Rotation : nouvelle hauteur de référence.
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        base = height();
      }
      base = Math.max(base, height());
      setShrunk(height() < base * 0.8);
    };
    const onFocusIn = (event: FocusEvent) => { setTyping(opensKeyboard(event.target)); };
    const onFocusOut = (event: FocusEvent) => { setTyping(opensKeyboard(event.relatedTarget)); };
    const target = viewport ?? window;
    target.addEventListener('resize', measure);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      target.removeEventListener('resize', measure);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
  return typing && shrunk;
}

/**
 * Navigation flottante en pilule : icônes seules, item actif clair (aria-current="page").
 * Un tap sur un autre onglet reprend où on l'avait laissé ; sur l'onglet actif, il remonte
 * à sa racine, puis en haut de page.
 */
export function BottomNav({ items }: BottomNavProps) {
  const { pathname } = useLocation();
  const keyboard = useKeyboardOpen();
  const onReselect = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
  };
  return (
    <nav aria-label="Navigation principale" data-bottom-nav="" className={cx(styles.nav, keyboard && styles.hidden)}>
      <ul className={styles.list}>
        {items.map((item) => {
          const active = inTab(pathname, item.to);
          const atRoot = pathname === item.to;
          return (
            <li key={item.to} className={styles.item}>
              <Link
                to={active ? item.to : (item.resume ?? item.to)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                title={item.label}
                className={cx(styles.link, active && styles.active)}
                onClick={active && atRoot ? onReselect : undefined}
              >
                <Icon name={item.icon} size={22} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
