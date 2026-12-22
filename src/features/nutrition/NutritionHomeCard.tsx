import { Link } from 'react-router';
import { useCaptures, useJournal, useTracking } from '@/data/queries';
import type { IsoDate } from '@/domain/model';
import { plural } from '@/domain/text';
import { Icon } from '@/ui';
import styles from './Nutrition.module.css';

/** Accueil : captures du jour et accès à l'espace Nutrition ; absent si le suivi est désactivé. */
export function NutritionHomeCard({ today }: { today: IsoDate }) {
  const journal = useJournal();
  const tracking = useTracking();
  const on = journal.isSuccess && tracking.nutrition;
  const captures = useCaptures(today, today, on);
  if (!on) return null;
  const n = captures.data?.length ?? 0;
  return (
    <Link to="/nutrition" className={styles.home}>
      <span className={styles.homeIcon}><Icon name="image" size={20} /></span>
      <span className={styles.homeText}>
        <span className={styles.homeTitle}>Nutrition du jour</span>{' '}
        <span className={styles.muted}>
          {n > 0 ? `${plural(n, 'capture', 'captures')} · touche pour en ajouter` : 'Aucune capture · touche pour en ajouter'}
        </span>
      </span>
      <Icon name="chevron" size={18} />
    </Link>
  );
}
