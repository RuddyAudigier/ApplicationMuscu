import styles from './WorkoutScreen.module.css';

/** Bouton − / + d'un champ numérique (cible tactile de 44 px). */
export function StepButton({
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
