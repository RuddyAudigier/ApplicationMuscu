import { useMemo, useState } from 'react';
import {
  CATALOG_FAMILIES,
  CLASSICS_PACK,
  EXERCISE_CATALOG,
  isOwned,
  searchCatalog,
  variantsSummary,
  type CatalogFamily,
} from '@/domain/exerciseCatalog';
import { Chip, Icon } from '@/ui';
import styles from './CatalogPicker.module.css';

interface Props {
  /** Noms déjà dans le compte (`ownedNames`) : grisés « Déjà ajouté ». */
  owned: Set<string>;
  /** Identifiants cochés de la base. */
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
}

/**
 * Base d'exercices à cocher : recherche, filtre par famille, « 6 classiques » en un toucher.
 * Partagé par le tutoriel et Exercices › Ajouter exo base ; l'ajout lui-même est fait par l'appelant.
 */
export function CatalogPicker({ owned, selected, onChange }: Props) {
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState<CatalogFamily | null>(null);
  const list = useMemo(() => searchCatalog(query, family), [query, family]);
  // Classiques pas encore dans le compte ; le raccourci disparaît quand ils sont tous cochés.
  const pack = EXERCISE_CATALOG.filter((e) => CLASSICS_PACK.includes(e.id) && !isOwned(e, owned)).map((e) => e.id);
  const showPack = pack.some((id) => !selected.has(id));

  const toggle = (id: string): void => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };

  return (
    <div className={styles.picker}>
      <label className={styles.search}>
        <Icon name="search" size={18} />
        <span className="visually-hidden">Rechercher dans la base d’exercices</span>
        <input
          type="search"
          value={query}
          placeholder="Rechercher (squat, curl, dos…)"
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
      </label>

      <div className={styles.filters} role="group" aria-label="Filtrer par famille">
        <Chip selected={family === null} onClick={() => { setFamily(null); }}>Tous</Chip>
        {CATALOG_FAMILIES.map((f) => (
          <Chip key={f} selected={family === f} onClick={() => { setFamily(family === f ? null : f); }}>
            {f}
          </Chip>
        ))}
      </div>

      {showPack && (
        <button
          type="button"
          className={styles.pack}
          onClick={() => {
            onChange(new Set([...selected, ...pack]));
          }}
        >
          <Icon name="bolt" size={20} className={styles.packIcon} />
          <span className={styles.packText}>
            <span className={styles.packTitle}>Les 6 classiques en un toucher</span>{' '}
            <span className={styles.packDetail}>Squat, couché, terre, tractions, militaire, rowing</span>
          </span>
        </button>
      )}

      {list.length === 0 ? (
        <p className={styles.empty} role="status">Aucun exercice trouvé. Tu pourras le créer toi-même.</p>
      ) : (
        <ul className={styles.list}>
          {list.map((e) => {
            const done = isOwned(e, owned);
            const on = selected.has(e.id);
            return (
              <li key={e.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done || on}
                  aria-disabled={done || undefined}
                  className={styles.item}
                  data-on={on || undefined}
                  data-done={done || undefined}
                  onClick={() => {
                    if (!done) toggle(e.id);
                  }}
                >
                  <span className={styles.box} aria-hidden="true">
                    <Icon name="check" size={14} />
                  </span>
                  <span className={styles.itemText}>
                    <span className={styles.itemName}>{e.name}</span>{' '}
                    <span className={styles.itemMeta}>{e.muscles.join(' · ')}</span>
                  </span>
                  <span className={styles.itemSide}>{done ? 'Déjà ajouté' : variantsSummary(e)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
