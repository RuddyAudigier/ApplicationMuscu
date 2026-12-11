import { useState } from 'react';
import { cx } from './cx';
import styles from './NoteLines.module.css';

export interface NoteLinesProps {
  /** Texte saisi : une ligne = un point. */
  text: string;
  /**
   * Nombre de lignes visibles avant « Tout voir » ; sans valeur, tout est affiché.
   * Replié, on montre `max - 1` lignes + le bouton, pour ne jamais cacher une seule ligne.
   */
  max?: number;
  /** Nom accessible du bouton (« Tout voir — remarques du coach »). */
  label?: string;
  className?: string;
}

/** Lignes non vides du texte, espaces de bord retirés et puces déjà tapées (« - », « • ») enlevées. */
function noteLines(text: string): string[] {
  return text
    .split(/\r\n?|\n/)
    .map((l) => l.trim().replace(/^[-•*·]\s+/, ''))
    .filter((l) => l !== '');
}

/**
 * Remarque sur plusieurs lignes : une seule ligne reste du texte simple ; au-delà, des puces serrées.
 * Avec `max`, la liste se replie et un bouton « +N » la déplie sur place.
 */
export function NoteLines({ text, max, label = 'Tout voir', className }: NoteLinesProps) {
  const [open, setOpen] = useState(false);
  const lines = noteLines(text);
  if (lines.length === 0) return null;
  if (lines.length === 1) return <span className={cx(styles.single, className)}>{lines[0]}</span>;
  const folded = max !== undefined && !open && lines.length > max;
  const shown = folded ? lines.slice(0, Math.max(1, max - 1)) : lines;
  const hidden = lines.length - shown.length;
  return (
    <span className={cx(styles.wrap, className)}>
      <ul className={styles.list}>
        {shown.map((l, i) => (
          <li key={i} className={styles.item}>{l}</li>
        ))}
      </ul>
      {max !== undefined && lines.length > max && (
        <button
          type="button"
          className={styles.more}
          aria-expanded={!folded}
          aria-label={folded ? `${label} (${String(hidden)} de plus)` : `Réduire — ${label}`}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {folded ? `+${String(hidden)} · tout voir` : 'Réduire'}
        </button>
      )}
    </span>
  );
}
