import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAdvice, useAppPath, useJournal, useSaveAdvice, useViewer } from '@/data/queries';
import { todayIso } from '@/domain/dates';
import type { GeneralAdvice, IsoDate } from '@/domain/model';
import { addDays } from '@/domain/planning';
import {
  defaultNight,
  formatSleepDuration,
  napList,
  napMinutes,
  nightBars,
  nightLabel,
  nightMinutes,
  sleepStats,
} from '@/domain/sleep';
import { Button, ErrorNotice, Field, Icon, PageHeader, SectionTitle, Skeleton, StatTile, useToast } from '@/ui';
import { statLines, statTiles } from './format';
import { SleepChart } from './SleepChart';
import { EntrySheet, type EntryKind, type EntryOrigin, type EntryValue } from './SleepEntry';
import styles from './Sleep.module.css';

interface Open { kind: EntryKind; initial: EntryValue; origin: EntryOrigin | null }

const ADVICE_ERROR = 'Consignes non enregistrées : vérifie ta connexion.';

/**
 * Consignes du coach sur le sommeil (`general_advice.sleep`), enregistrées à la sortie du champ.
 * `readOnly` (espace coach) : texte seul, rien s'il est vide.
 */
function SleepAdvice({ readOnly = false }: { readOnly?: boolean }) {
  const advice = useAdvice();
  if (!advice.isSuccess) return null;
  const base = advice.data ?? { training: '', nutrition: '', sleep: '' };
  if (readOnly) {
    if (base.sleep.trim() === '') return null;
    return (
      <section className={styles.section} aria-labelledby="sleep-advice">
        <SectionTitle id="sleep-advice">Consignes du coach</SectionTitle>
        <p className={styles.advice}>{base.sleep}</p>
      </section>
    );
  }
  // Texte relu (autre appareil, enregistrement) : le champ repart de la version enregistrée.
  return <SleepAdviceField key={base.sleep} base={base} />;
}

/** Consignes de sommeil du coach, enregistrées à la sortie du champ. */
function SleepAdviceField({ base }: { base: GeneralAdvice }) {
  const toast = useToast();
  const save = useSaveAdvice();
  const saved = base.sleep;
  const [text, setText] = useState(saved);
  return (
    <section className={styles.section} aria-labelledby="sleep-advice">
      <SectionTitle id="sleep-advice">Consignes du coach</SectionTitle>
      <Field
        as="textarea"
        label="Consignes du coach — sommeil"
        rows={3}
        value={text}
        placeholder="Ex. couché avant 23 h, pas d’écran 30 min avant"
        onChange={(e) => {
          setText(e.target.value);
        }}
        onBlur={() => {
          const value = text.trim();
          if (value === saved.trim()) return;
          save.mutate({ ...base, sleep: value }, {
            onError: () => {
              toast.show(ADVICE_ERROR, 'error');
            },
          });
        }}
      />
    </section>
  );
}

/** Nuit ou sieste de la liste : touchée pour la modifier, simple ligne en lecture seule. */
function Entry({ onEdit, children }: { onEdit: (() => void) | null; children: ReactNode }) {
  if (!onEdit) return <div className={styles.entry}>{children}</div>;
  return (
    <button type="button" className={styles.entry} onClick={onEdit}>
      {children}
    </button>
  );
}

/** Sommeil : nuits et siestes, graphique, consignes du coach et accès au bilan (lecture seule chez le coach). */
export function SleepScreen() {
  const readOnly = useViewer() !== null;
  const appPath = useAppPath();
  const journal = useJournal();
  const today = todayIso();
  const [open, setOpen] = useState<Open | null>(null);

  const sleep = journal.data?.sleep ?? {};
  const naps = journal.data?.naps ?? {};
  const week = sleepStats(sleep, naps, addDays(today, -6), today, today);
  const bars = nightBars(sleep, naps, addDays(today, -13), today);
  const preset = defaultNight(sleep);
  const nights = Object.entries(sleep).sort(([a], [b]) => (a < b ? 1 : -1));
  const napItems = napList(naps);
  const dates = [...new Set([...nights.map(([d]) => d), ...napItems.map((n) => n.date)])].sort().reverse();

  const editNight = (date: IsoDate): void => {
    const n = sleep[date];
    setOpen({
      kind: 'night',
      initial: { date, from: n?.bed ?? preset.bed, to: n?.wake ?? preset.wake },
      origin: n ? { kind: 'night', date } : null,
    });
  };

  return (
    <div className={styles.screen}>
      <PageHeader title="Sommeil" />

      {journal.isError && (
        <ErrorNotice message="Impossible de charger tes nuits. Vérifie ta connexion puis réessaie." onRetry={() => void journal.refetch()} />
      )}
      {journal.isPending && (
        <div aria-busy="true" className={styles.section}>
          <span className="visually-hidden">Chargement du sommeil…</span>
          <Skeleton height={90} />
          <Skeleton height={200} />
        </div>
      )}

      {journal.isSuccess && (
        <>
          {!readOnly && (
            <div className={styles.actions}>
              <Button variant="accent" icon="plus" onClick={() => { editNight(today); }}>
                Ajouter une nuit
              </Button>
              <Button
                variant="secondary"
                icon="plus"
                onClick={() => {
                  setOpen({ kind: 'nap', initial: { date: today, from: '13:30', to: '14:00' }, origin: null });
                }}
              >
                Ajouter une sieste
              </Button>
            </div>
          )}

          <section className={styles.section} aria-labelledby="sleep-week">
            <SectionTitle id="sleep-week">7 derniers jours</SectionTitle>
            <div className={styles.stats}>
              {statTiles(week).map((t) => (
                <StatTile key={t.label} size="sm" tone={t.accent ? 'accent' : 'default'} value={t.value} label={t.label} />
              ))}
            </div>
            <dl className={styles.lines}>
              {statLines(week).map((l) => (
                <div key={l.label} className={styles.lineRow}>
                  <dt>{l.label}</dt>
                  <dd>{l.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={styles.section} aria-labelledby="sleep-chart">
            <SectionTitle id="sleep-chart">14 dernières nuits</SectionTitle>
            <SleepChart bars={bars} sleep={sleep} label="Nuits des 14 derniers jours" />
          </section>

          <Link to={appPath('/sommeil/bilan')} className={styles.reviewLink}>
            <span>Bilan sommeil de la semaine</span>
            <Icon name="chevron" size={18} />
          </Link>

          <SleepAdvice readOnly={readOnly} />

          <section className={styles.section} aria-labelledby="sleep-list">
            <SectionTitle id="sleep-list">Nuits et siestes</SectionTitle>
            {dates.length === 0 ? (
              <p className={styles.muted}>Aucune nuit saisie pour l’instant.</p>
            ) : (
              <ul className={styles.list}>
                {dates.map((date) => {
                  const n = sleep[date];
                  const m = n ? nightMinutes(n) : null;
                  return (
                    <li key={date} className={styles.dayGroup}>
                      {n && m !== null ? (
                        <Entry onEdit={readOnly ? null : () => { editNight(date); }}>
                          <span className={styles.entryMain}>
                            <span>{nightLabel(date)}</span>
                            <span className={styles.muted}>{n.bed} → {n.wake}</span>
                          </span>
                          <span className={styles.entryValue}>{formatSleepDuration(m)}</span>
                        </Entry>
                      ) : null}
                      {napItems.filter((x) => x.date === date).map((x) => (
                        <Entry
                          key={`${x.date}-${String(x.index)}`}
                          onEdit={readOnly ? null : () => {
                            setOpen({
                              kind: 'nap',
                              initial: { date: x.date, from: x.nap.start, to: x.nap.end },
                              origin: { kind: 'nap', date: x.date, index: x.index },
                            });
                          }}
                        >
                          <span className={styles.entryMain}>
                            <span>Sieste du {date.slice(8, 10)}/{date.slice(5, 7)}</span>
                            <span className={styles.muted}>{x.nap.start} → {x.nap.end}</span>
                          </span>
                          <span className={styles.entryValue}>{formatSleepDuration(napMinutes(x.nap) ?? 0)}</span>
                        </Entry>
                      ))}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {open && !readOnly && (
        <EntrySheet
          kind={open.kind}
          initial={open.initial}
          origin={open.origin}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
