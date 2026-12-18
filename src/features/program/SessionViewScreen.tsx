import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useAppPath, useExercises, useJournal, useSessions, useViewer } from '@/data/queries';
import { setupFor, supersetsForSession, warmupsForSession, type WarmupStep } from '@/domain/journal';
import { partnerOf } from '@/domain/supersets';
import { variantLabel } from '@/domain/variants';
import { coachNotesPath } from '@/features/exercises';
import { variantKeyOf, variantsOf } from '@/features/workout';
import { buttonClasses, cx, ErrorNotice, NoteLines, PageHeader, SectionTitle, Skeleton } from '@/ui';
import { seriesLabel } from './programModel';
import styles from './SessionViewScreen.module.css';

/** Échauffement groupé par bloc, dans l'ordre d'apparition des blocs. */
function byBlock(steps: WarmupStep[]): { block: string; steps: WarmupStep[] }[] {
  const out: { block: string; steps: WarmupStep[] }[] = [];
  for (const s of steps) {
    const group = out.find((g) => g.block === s.block);
    if (group) group.steps.push(s);
    else out.push({ block: s.block, steps: [s] });
  }
  return out;
}

/** Séance du programme en lecture seule : exercices, séries, supersets, échauffement, réglages, remarques du coach. */
export function SessionViewScreen() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const coach = useViewer() !== null;
  const appPath = useAppPath();
  const sessionsQuery = useSessions();
  const exercisesQuery = useExercises();
  const journalQuery = useJournal();
  const session = sessionsQuery.data?.find((s) => s.id === sessionId);
  const journal = journalQuery.data;

  const header = (
    <PageHeader
      title="Séance"
      decorative={!!session}
      onBack={() => {
        // Arrivée directe (lien, rechargement) : pas d'historique où revenir.
        if (location.key === 'default') void navigate(appPath('/program'));
        else void navigate(-1);
      }}
    />
  );

  if (sessionsQuery.isPending || exercisesQuery.isPending || journalQuery.isPending) {
    return (
      <div className={styles.screen}>
        {header}
        <div role="status" aria-busy="true" className={styles.list}>
          <span className="visually-hidden">Chargement de la séance…</span>
          <Skeleton height={44} width="60%" />
          <Skeleton height={120} />
          <Skeleton height={120} />
        </div>
      </div>
    );
  }

  const failed = [sessionsQuery, exercisesQuery, journalQuery].filter((q) => q.isError);
  if (failed.length > 0) {
    return (
      <div className={styles.screen}>
        {header}
        <ErrorNotice
          message="Impossible de charger la séance. Vérifie ta connexion puis réessaie."
          onRetry={() => {
            for (const q of failed) void q.refetch();
          }}
        />
      </div>
    );
  }

  if (!session) {
    return (
      <div className={styles.screen}>
        {header}
        <p className={styles.muted}>Cette séance n’existe plus ou le lien est incorrect.</p>
      </div>
    );
  }

  const title = session.cycle ? `Cycle ${session.cycle} · ${session.name}` : session.name;
  const warmups = byBlock(warmupsForSession(journal, session.id));
  const pairs = supersetsForSession(journal, session.id);

  return (
    <div className={styles.screen}>
      {header}
      <h1 className={styles.title}>
        {session.cycle && <span className={styles.code}>Cycle {session.cycle}</span>}
        {session.name}
      </h1>

      {warmups.length > 0 && (
        <section className={styles.section} aria-labelledby="view-warmup">
          <SectionTitle id="view-warmup">Échauffement</SectionTitle>
          <div className={styles.warmup}>
            {warmups.map((g) => (
              <div key={g.block} className={styles.warmupGroup}>
                {g.block !== '' && <p className={styles.block}>{g.block}</p>}
                <ul className={styles.plain}>
                  {g.steps.map((s) => (
                    <li key={s.id} className={styles.warmupRow}>
                      <span className={styles.warmupName}>{s.name}</span>
                      {s.dosage !== '' && <span className={styles.dosage}>{s.dosage}</span>}
                      {s.note !== '' && <span className={styles.note}>{s.note}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className={styles.section} aria-labelledby="view-exercises">
        <SectionTitle id="view-exercises">Exercices</SectionTitle>
        {session.exercises.length === 0 ? (
          <p className={styles.muted}>Aucun exercice.</p>
        ) : (
          <ol className={styles.list}>
            {session.exercises.map((se, i) => {
              const exercise = exercisesQuery.data?.find((e) => e.id === se.exerciseId);
              const partner = partnerOf(pairs, se.exerciseId);
              const partnerName = session.exercises.find((e) => e.exerciseId === partner)?.name;
              const variants = variantsOf(exercise, se.exerciseId).map((v) => {
                const key = variantKeyOf(v);
                return {
                  key,
                  name: variantLabel(v.name),
                  setup: setupFor(journal?.setups, se.exerciseId, key),
                  coach: setupFor(journal?.coachNotes, se.exerciseId, key),
                };
              });
              const general = exercise?.coachNotes.trim() ?? '';
              const coachLines = [
                ...(general === '' ? [] : [{ key: 'general', label: 'Général', text: general }]),
                ...variants.filter((v) => v.coach !== '').map((v) => ({ key: v.key, label: v.name, text: v.coach })),
              ];
              const setups = variants.filter((v) => v.setup !== '');
              return (
                <li key={se.exerciseId} className={cx(styles.card, partner !== null && styles.superset)}>
                  <div className={styles.cardHead}>
                    <h2 className={styles.name}>
                      <span className={styles.index}>{i + 1}</span> {exercise?.name ?? se.name}
                    </h2>
                    <span className={styles.series}>{seriesLabel(se.series)}</span>
                  </div>
                  {partnerName && <p className={styles.supersetTag}>Superset avec {partnerName}</p>}
                  <p className={styles.variants}>{variants.map((v) => v.name).join(' · ')}</p>
                  {setups.length > 0 && (
                    <dl className={styles.notes}>
                      {setups.map((v) => (
                        <div key={v.key} className={styles.noteRow}>
                          <dt className={styles.noteLabel}>Réglage{variants.length > 1 ? ` — ${v.name}` : ''}</dt>
                          <dd className={styles.noteText}><NoteLines text={v.setup} /></dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {coachLines.length > 0 && (
                    <dl className={cx(styles.notes, styles.coach)}>
                      {coachLines.map((c) => (
                        <div key={c.key} className={styles.noteRow}>
                          <dt className={styles.noteLabel}>Coach — {c.label}</dt>
                          <dd className={styles.noteText}><NoteLines text={c.text} /></dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {!coach && session.exercises.length > 0 && (
        <Link
          to={coachNotesPath(session.exercises.map((e) => e.exerciseId), title)}
          className={buttonClasses('accent', 'lg', true)}
        >
          Saisir les remarques du coach
        </Link>
      )}
    </div>
  );
}
