import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAppPath, useCycleState, useJournal, usePerformances, useSessions, useViewer, useWeekPlan } from '@/data/queries';
import { blockReview, compareBlocks, recentBlocks, type BlockComparison, type BlockRange, type BlockReview } from '@/domain/blockReview';
import { defaultCycleState } from '@/domain/cycles';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { emptyJournal, setBlockNote, type Journal } from '@/domain/journal';
import { buildPdf, preloadPdf } from '@/platform/pdf';
import { shareFile } from '@/platform/share';
import { useJournalSync } from '@/features/workout';
import { Button, ErrorNotice, Field, NoteLines, PageHeader, SectionTitle, Skeleton, StatTile, useToast } from '@/ui';
import styles from './ReviewScreen.module.css';
import { blockLabel, deltaLabel, deltaTrend, energyValue, prLabel, prValue, reviewFileName, reviewPdfModel } from './format';

const NOTE_ERROR = 'Ressenti non enregistré : vérifie ta connexion.';

/** Ressenti du bloc : enregistré à la sortie du champ (journal sérialisé, jamais écrasé hors ligne). */
function BlockNote({ block, journal, onNote }: { block: BlockRange; journal: Journal | null; onNote: (note: string) => void }) {
  const toast = useToast();
  const syncJournal = useJournalSync();
  const saved = journal?.blockNotes[block.start] ?? '';
  const [text, setText] = useState(saved);
  // Quitter l'écran sans quitter le champ : le ressenti est quand même enregistré.
  const pending = useRef({ text, saved, start: block.start, syncJournal });
  useEffect(() => {
    pending.current = { text, saved, start: block.start, syncJournal };
  }, [text, saved, block.start, syncJournal]);
  useEffect(
    () => () => {
      const { text: t, saved: s, start, syncJournal: sync } = pending.current;
      if (t !== s) void sync((j) => setBlockNote(j, start, t));
    },
    [],
  );
  return (
    <section className={styles.section} aria-labelledby="review-note">
      <SectionTitle id="review-note">Ressenti du bloc</SectionTitle>
      <Field
        as="textarea"
        label="Ressenti du bloc"
        rows={4}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onNote(e.target.value);
        }}
        onBlur={() => {
          if (text === saved) return;
          void syncJournal((j) => setBlockNote(j, block.start, text)).then((ok) => {
            if (!ok) toast.show(NOTE_ERROR, 'error');
          });
        }}
      />
    </section>
  );
}

/** Ressenti du bloc en lecture seule (espace coach : le journal de l'athlète n'est pas modifiable). */
function BlockNoteView({ note }: { note: string }) {
  return (
    <section className={styles.section} aria-labelledby="review-note">
      <SectionTitle id="review-note">Ressenti du bloc</SectionTitle>
      {note.trim() === '' ? <p className={styles.none}>Aucun ressenti.</p> : <NoteLines text={note} className={styles.line} />}
    </section>
  );
}

/** Une ligne « valeur du bloc · bloc précédent · écart ». */
function CompareRow({ label, now, before, nowValue, beforeValue }: {
  label: string; now: string; before: string; nowValue: number | null; beforeValue: number | null;
}) {
  const delta = deltaLabel(nowValue, beforeValue);
  return (
    <li className={styles.row}>
      <span className={styles.rowMain}>
        <span className={styles.rowName}>{label}</span>
        <span className={styles.rowMeta}>Bloc préc. : {before}</span>
      </span>
      <span className={styles.compareValue}>
        <span className={styles.rowValue}>{now}</span>
        {delta !== '' && (
          <span className={styles.delta} data-trend={deltaTrend(nowValue, beforeValue)}>{delta}</span>
        )}
      </span>
    </li>
  );
}

/** Bloc affiché face au bloc précédent du même cycle (A face à A). */
function Comparison({ c }: { c: BlockComparison | null }) {
  return (
    <section className={styles.section} aria-labelledby="review-compare">
      <SectionTitle id="review-compare">Face au bloc précédent</SectionTitle>
      {c === null ? (
        <p className={styles.none}>Pas de bloc précédent du même cycle à comparer.</p>
      ) : (
        <>
          <p className={styles.line}>{blockLabel(c.previous)}</p>
          <ul className={styles.list}>
            <CompareRow
              label="Séances faites"
              now={String(c.sessionsDone.now)}
              before={String(c.sessionsDone.before)}
              nowValue={c.sessionsDone.now}
              beforeValue={c.sessionsDone.before}
            />
            <CompareRow label="PR" now={String(c.prs.now)} before={String(c.prs.before)} nowValue={c.prs.now} beforeValue={c.prs.before} />
            <CompareRow
              label="Énergie moyenne"
              now={c.blockEnergy.now === null ? '—' : energyValue(c.blockEnergy.now)}
              before={c.blockEnergy.before === null ? '—' : energyValue(c.blockEnergy.before)}
              nowValue={c.blockEnergy.now}
              beforeValue={c.blockEnergy.before}
            />
            {c.energies.map((e) => (
              <CompareRow
                key={e.exercise}
                label={`Énergie · ${e.exercise}`}
                now={energyValue(e.now)}
                before={energyValue(e.before)}
                nowValue={e.now}
                beforeValue={e.before}
              />
            ))}
          </ul>
          {c.stalled.length > 0 && (
            <div className={styles.stalled}>
              <p className={styles.stalledTitle}>Sans PR depuis 2 blocs {c.previous.cycle} · à voir avec le coach</p>
              <ul className={styles.list}>
                {c.stalled.map((n) => (
                  <li key={n} className={styles.stalledRow}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Sections du bilan : records, exercices sans PR, énergie, ressentis et états généraux. */
function Counts({ r }: { r: BlockReview }) {
  return (
    <>
      <section className={styles.section} aria-labelledby="review-pr">
        <SectionTitle id="review-pr">Records</SectionTitle>
        {r.prs.length === 0 ? (
          <p className={styles.none}>Aucun PR sur ce bloc.</p>
        ) : (
          <ul className={styles.list}>
            {r.prs.map((pr) => (
              <li key={pr.key} className={styles.row}>
                <span className={styles.rowMain}>
                  <span className={styles.rowName}>{prLabel(pr)}</span>
                  <span className={styles.rowMeta}>{isoToShortFr(pr.date)}</span>
                </span>
                <span className={styles.rowValue}>{prValue(pr)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="review-nopr">
        <SectionTitle id="review-nopr">Sans PR</SectionTitle>
        {r.exercisesWithoutPr.length === 0 ? (
          <p className={styles.none}>Aucun exercice sans PR.</p>
        ) : (
          <ul className={styles.list}>
            {r.exercisesWithoutPr.map((n) => (
              <li key={n} className={styles.row}>
                <span className={styles.rowName}>{n}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="review-energy">
        <SectionTitle id="review-energy">Énergie par exercice</SectionTitle>
        {r.energies.length === 0 ? (
          <p className={styles.none}>Aucune énergie notée.</p>
        ) : (
          <>
            {r.blockEnergy !== null && (
              <p className={styles.line}>Moyenne du bloc : {energyValue(r.blockEnergy)}</p>
            )}
            <ul className={styles.list}>
              {r.energies.map((e) => (
                <li key={e.exercise} className={styles.row}>
                  <span className={styles.rowName}>{e.exercise}</span>
                  <span className={styles.rowValue}>{energyValue(e.average)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className={styles.section} aria-labelledby="review-notes">
        <SectionTitle id="review-notes">Ressentis par exercice</SectionTitle>
        {r.notes.length === 0 ? (
          <p className={styles.none}>Aucun ressenti noté.</p>
        ) : (
          <ul className={styles.list}>
            {r.notes.flatMap((n) =>
              n.items.map((it, i) => (
                <li key={`${n.exercise}-${it.date}-${String(i)}`} className={styles.moodRow}>
                  <span className={styles.rowMeta}>{n.exercise} · {isoToShortFr(it.date)}</span>
                  <span>{it.note}</span>
                </li>
              )))}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="review-mood">
        <SectionTitle id="review-mood">États généraux</SectionTitle>
        {r.moods.length === 0 ? (
          <p className={styles.none}>Aucun état général noté.</p>
        ) : (
          <ul className={styles.list}>
            {r.moods.map((m, i) => (
              <li key={`${m.date}-${String(i)}`} className={styles.moodRow}>
                <span className={styles.rowMeta}>{isoToShortFr(m.date)} · {m.sessionName}</span>
                <span>{m.mood}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** Bilan d'un bloc A ou B : chiffres, comparaison, ressenti et envoi au coach. */
export function ReviewScreen() {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const viewer = useViewer();
  const appPath = useAppPath();
  const today = todayIso();
  const cycleQuery = useCycleState();
  const sessionsQuery = useSessions();
  const perfsQuery = usePerformances();
  const planQuery = useWeekPlan();
  const journalQuery = useJournal();

  const cycleState = cycleQuery.isSuccess ? (cycleQuery.data ?? defaultCycleState(today)) : null;
  // Deux blocs de plus que la liste : le plus ancien affiché a aussi son bloc précédent du même cycle.
  const allBlocks = useMemo(() => (cycleState ? recentBlocks(cycleState, today, 8) : []), [cycleState, today]);
  const [selected, setSelected] = useState<string | null>(null);
  const { blocks, block, previous } = useMemo(() => {
    const shown = allBlocks.slice(0, 6);
    const i = Math.max(0, shown.findIndex((b) => b.start === selected));
    // Les cycles alternent : le bloc précédent du même cycle est deux crans plus loin.
    return { blocks: shown, block: shown[i] ?? null, previous: allBlocks[i + 2] ?? null };
  }, [allBlocks, selected]);

  const sessions = sessionsQuery.data;
  const perfs = perfsQuery.data;
  const review = useMemo(
    () =>
      block && cycleState && sessions && perfs && journalQuery.isSuccess
        ? blockReview({
            block, today, plan: planQuery.data ?? null, sessions, cycleState, perfs,
            journal: journalQuery.data ?? emptyJournal(),
          })
        : null,
    [block, today, planQuery.data, sessions, cycleState, perfs, journalQuery.isSuccess, journalQuery.data],
  );
  const comparison = useMemo(() => {
    if (!review || !previous || !cycleState || !sessions || !perfs) return null;
    const before = blockReview({
      block: previous, today, plan: planQuery.data ?? null, sessions, cycleState, perfs,
      journal: journalQuery.data ?? emptyJournal(),
    });
    return compareBlocks(previous, review, before);
  }, [review, previous, today, planQuery.data, sessions, cycleState, perfs, journalQuery.data]);

  // Note en cours de saisie, pour l'export (le journal n'est écrit qu'à la sortie du champ).
  const [draft, setDraft] = useState<{ start: string; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  // Charge jsPDF dès l'affichage : au clic, le partage reste dans la fenêtre d'activation.
  useEffect(() => {
    preloadPdf().catch(() => undefined);
  }, []);

  const failed = [cycleQuery, sessionsQuery, perfsQuery, journalQuery, planQuery].filter((q) => q.isError);
  const loading = !failed.length && (!block || !review || planQuery.isPending);

  const send = async (): Promise<void> => {
    if (!block || !review) return;
    const savedNote = journalQuery.data?.blockNotes[block.start] ?? '';
    const note = draft?.start === block.start ? draft.text : savedNote;
    setSending(true);
    try {
      let file: File;
      const name = reviewFileName(block);
      try {
        const blob = await buildPdf(reviewPdfModel(block, review, note, comparison));
        file = new File([blob], name, { type: 'application/pdf' });
      } catch {
        toast.show('Impossible de générer le PDF. Réessaie dans un instant.', 'error');
        return;
      }
      try {
        const result = await shareFile(file, {
          title: `Bilan du bloc · ${blockLabel(block)}`,
          text: `Bilan du bloc : ${blockLabel(block)}.`,
          dialogTitle: viewer ? 'Partager le bilan' : 'Envoyer au coach',
        });
        if (result === 'shared') toast.show('Bilan partagé.', 'success');
        else if (result === 'downloaded') toast.show(`PDF téléchargé : ${name}`, 'success');
      } catch {
        toast.show('Le partage du PDF a échoué : il n’a pas été envoyé. Réessaie dans un instant.', 'error');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={styles.screen}>
      <PageHeader
        title="Bilan du bloc"
        onBack={() => {
          // Arrivée directe (lien, rechargement) : pas d'historique où revenir.
          if (location.key === 'default') void navigate(appPath('/'));
          else void navigate(-1);
        }}
      />

      {failed.length > 0 && (
        <ErrorNotice
          message="Impossible de charger le bilan. Vérifie ta connexion puis réessaie."
          onRetry={() => {
            for (const q of failed) void q.refetch();
          }}
        />
      )}

      {loading && (
        <div aria-busy="true" className={styles.skeletons}>
          <span className="visually-hidden">Chargement du bilan…</span>
          <Skeleton height={44} />
          <Skeleton height={90} />
          <Skeleton height={160} />
        </div>
      )}

      {block && review && !loading && failed.length === 0 && (
        <>
          <Field
            as="select"
            label="Bloc"
            value={block.start}
            onChange={(e) => {
              setSelected(e.target.value);
            }}
          >
            {blocks.map((b) => (
              <option key={b.start} value={b.start}>{blockLabel(b)}</option>
            ))}
          </Field>

          <div className={styles.stats}>
            <StatTile
              size="sm"
              tone="accent"
              value={`${String(review.sessionsDone)}/${String(review.sessionsPlanned)}`}
              label="séances faites"
            />
            <StatTile size="sm" value={review.sessionsSkipped} label={review.sessionsSkipped > 1 ? 'sautées' : 'sautée'} />
            <StatTile size="sm" value={review.sessionsMissed} label={review.sessionsMissed > 1 ? 'manquées' : 'manquée'} />
            <StatTile size="sm" value={review.prs.length} label="PR" />
          </div>

          <Comparison c={comparison} />

          <Counts r={review} />

          {viewer ? (
            <BlockNoteView note={journalQuery.data?.blockNotes[block.start] ?? ''} />
          ) : (
            <BlockNote
              key={block.start}
              block={block}
              journal={journalQuery.data ?? null}
              onNote={(text) => {
                setDraft({ start: block.start, text });
              }}
            />
          )}

          <Button variant="accent" size="lg" fullWidth icon="share" loading={sending} onClick={() => void send()}>
            Exporter en PDF
          </Button>
        </>
      )}
    </div>
  );
}
