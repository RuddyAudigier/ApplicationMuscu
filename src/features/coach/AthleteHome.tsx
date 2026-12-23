import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  useAthleteNotes, useCaptures, useCycleState, useEndCoachLink, usePerformances, useSaveAthleteNotes, useTracking,
} from '@/data/queries';
import { weekLabel } from '@/domain/checkin';
import { agoLabel, displayName, firstName } from '@/domain/coach';
import { defaultCycleState } from '@/domain/cycles';
import { todayIso } from '@/domain/dates';
import { shortDayLabel } from '@/domain/nutrition';
import { CheckinHistory } from '@/features/checkin';
import { MonthCalendar } from '@/features/home';
import { Button, ConfirmDialog, ErrorNotice, Field, Icon, PageHeader, SectionTitle, Skeleton, StatTile, useToast, useDraft } from '@/ui';
import { athleteBase, forgetAthlete, useActiveLink } from './AthleteScope';
import { ReviewList } from './ReviewList';
import { useAthleteSummary } from './useAthleteSummary';
import styles from './Coach.module.css';

/** Écrans de l'athlète ; un suivi qu'il a coupé reste affiché, grisé, pour que le coach sache pourquoi il est vide. */
function AthleteNav({ base, name, today }: { base: string; name: string; today: string }) {
  const tracking = useTracking();
  const captures = useCaptures(today, today, tracking.nutrition);
  const n = captures.data?.length ?? 0;
  const items: { to: string; label: string; detail: string; off?: boolean }[] = [
    { to: '/program', label: 'Programme', detail: 'Ses séances et exercices, modifiables' },
    { to: '/journal', label: 'Journal', detail: 'Toutes ses séances, série par série' },
    { to: '/bilan', label: 'Bilan du bloc', detail: 'Progression du bloc en cours' },
    { to: '/records', label: 'Records', detail: 'Meilleures séries par exercice' },
    { to: '/nutrition', label: 'Nutrition', detail: `Captures jour par jour${n > 0 ? ` · ${String(n)} aujourd’hui` : ''}`, off: !tracking.nutrition },
    { to: '/sommeil', label: 'Sommeil', detail: 'Nuits et siestes', off: !tracking.sleep },
  ];
  return (
    <nav className={styles.nav} aria-label="Écrans de l’athlète">
      {items.map((i) => (i.off ? (
        <div key={i.to} className={styles.navOff}>
          <span>{i.label}</span>
          <span className={styles.navDetail}>Non suivi par {name}</span>
        </div>
      ) : (
        <Link key={i.to} to={`${base}${i.to}`} className={styles.navLink}>
          <span>{i.label}</span>
          <span className={styles.navDetail}>{i.detail}</span>
        </Link>
      )))}
    </nav>
  );
}

/** Notes privées du coach, enregistrées à la sortie du champ ; jamais visibles de l'athlète. */
function PrivateNotes({ athleteId }: { athleteId: string }) {
  const notes = useAthleteNotes(athleteId);
  if (notes.isPending) return <Skeleton height={90} />;
  if (notes.data === undefined) return <ErrorNotice message="Notes privées indisponibles." onRetry={() => void notes.refetch()} />;
  return <NotesField athleteId={athleteId} saved={notes.data} />;
}

function NotesField({ athleteId, saved }: { athleteId: string; saved: string }) {
  const toast = useToast();
  const save = useSaveAthleteNotes(athleteId);
  const [text, setText] = useDraft(saved);
  return (
    <Field
      as="textarea"
      label="Notes privées (invisibles de l’athlète)"
      rows={4}
      value={text}
      placeholder="Ex. objectif compétition en juin, épaule fragile"
      onChange={(e) => { setText(e.target.value); }}
      onBlur={() => {
        if (text.trim() === saved.trim()) return;
        save.mutate(text, { onError: () => { toast.show('Notes non enregistrées : vérifie ta connexion.', 'error'); } });
      }}
    />
  );
}

/** Accueil de l'espace d'un athlète : résumé, séances à commenter, accès aux écrans, manquées, calendrier, notes, fin du lien. */
export function AthleteHome() {
  const { athleteId = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const today = todayIso();
  const { link } = useActiveLink(athleteId);
  const { summary, checkins, newCheckins, failed, retry } = useAthleteSummary(athleteId);
  const perfs = usePerformances();
  const cycle = useCycleState();
  const end = useEndCoachLink();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const base = athleteBase(athleteId);
  const name = link ? displayName(link.athleteName, link.invitedEmail) : '';
  const cycleState = cycle.data !== undefined ? (cycle.data ?? defaultCycleState(today)) : null;

  return (
    <div className={styles.screen}>
      <PageHeader title={name} onBack={() => { void navigate('/coach'); }} />

      {failed && <ErrorNotice message="Impossible de charger les données de l’athlète." onRetry={retry} />}
      {!summary && !failed && <Skeleton height={120} />}

      {summary && (
        <>
          <div className={styles.stats}>
            <StatTile size="sm" tone="accent" value={summary.cycle ?? '—'} label={summary.week ? `sem. ${String(summary.week)}/${String(summary.weeks)}` : 'cycle'} />
            <StatTile size="sm" value={summary.blockPrs.length} label="PR ce bloc" />
            <StatTile size="sm" value={summary.lastSession ? agoLabel(summary.lastSession.date, today) : '—'} label="dernière séance" />
          </div>

          {summary.blockEnding && summary.daysLeft !== null && (
            <Link to={`${base}/bilan`} className={styles.blockEnd}>
              <Icon name="trend" size={18} />
              {summary.daysLeft <= 1 ? 'Dernier jour du bloc' : `Fin du bloc dans ${String(summary.daysLeft)} jours`} : bilan prêt
            </Link>
          )}
        </>
      )}

      <section className={styles.section} aria-labelledby="athlete-checkins">
        <SectionTitle id="athlete-checkins">Bilans de la semaine</SectionTitle>
        {newCheckins[0] && (
          <Link to={`${base}/bilan-semaine?semaine=${newCheckins[0].week}`} className={styles.checkinRow}>
            <Icon name="book" size={18} />
            <span className={styles.rowLink}>
              <span className={styles.rowTitle}>Nouveau bilan à lire</span>
              <span className={styles.muted}>Semaine du {weekLabel(newCheckins[0].week)} · note {newCheckins[0].score}/10</span>
            </span>
            <Icon name="chevron" size={18} />
          </Link>
        )}
        {!checkins ? (
          !failed && <Skeleton height={56} />
        ) : checkins.length === 0 ? (
          <p className={styles.help}>Aucun bilan envoyé pour l’instant. {name} le remplit dans l’app à partir du vendredi.</p>
        ) : (
          <CheckinHistory
            checkins={checkins.filter((c) => c.week !== newCheckins[0]?.week).slice(0, 4)}
            href={(w) => `${base}/bilan-semaine?semaine=${w}`}
            isNew={(w) => newCheckins.some((c) => c.week === w)}
          />
        )}
      </section>

      {summary && (
        <section className={styles.section} aria-labelledby="athlete-review">
          <ReviewList
            athleteId={athleteId}
            name={name}
            reviews={summary.toReview}
            title={<SectionTitle id="athlete-review">Séances à commenter</SectionTitle>}
          />
        </section>
      )}

      {summary && summary.missed.length > 0 && (
        <section className={styles.section} aria-labelledby="athlete-missed">
          <SectionTitle id="athlete-missed">Séances manquées cette semaine</SectionTitle>
          <ul className={styles.list}>
            {summary.missed.map((o) => (
              <li key={o.day} className={styles.row}>
                <span className={styles.rowMain}>
                  <span className={styles.reviewKicker}>Séance prévue · {shortDayLabel(o.date)} · cycle {o.code}</span>
                  <span className={styles.rowTitle}>{o.session.name}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section} aria-labelledby="athlete-data">
        <SectionTitle id="athlete-data">Son entraînement</SectionTitle>
        <AthleteNav base={base} name={firstName(name)} today={today} />
      </section>

      {cycleState && perfs.data && (
        <MonthCalendar
          perfs={perfs.data}
          cycleState={cycleState}
          today={today}
          title="Calendrier"
          missed={summary?.missed.map((o) => o.date) ?? []}
        />
      )}

      <section className={styles.section} aria-labelledby="athlete-notes">
        <SectionTitle id="athlete-notes">Mes notes</SectionTitle>
        <PrivateNotes athleteId={athleteId} />
      </section>

      {link && (
        <Button variant="ghost" icon="x" onClick={() => { setConfirmEnd(true); }}>
          Mettre fin au coaching
        </Button>
      )}

      <ConfirmDialog
        open={confirmEnd}
        title={`Ne plus coacher ${name} ?`}
        message="Tu perds aussitôt l’accès à ses données, et tes notes privées sur cet athlète sont effacées. Il faudra une nouvelle invitation pour reprendre."
        confirmLabel="Mettre fin"
        danger
        onCancel={() => { setConfirmEnd(false); }}
        onConfirm={() => {
          setConfirmEnd(false);
          if (!link) return;
          end.mutate(link.id, {
            onSuccess: () => {
              forgetAthlete(athleteId);
              toast.show('Coaching terminé.', 'success');
              void navigate('/coach', { replace: true });
            },
            onError: (err) => { toast.show(err.message, 'error'); },
          });
        }}
      />
    </div>
  );
}
