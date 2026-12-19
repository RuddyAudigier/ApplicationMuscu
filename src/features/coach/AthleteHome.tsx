import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAthleteNotes, useCycleState, useEndCoachLink, usePerformances, useSaveAthleteNotes } from '@/data/queries';
import { weekLabel } from '@/domain/checkin';
import { agoLabel, displayName } from '@/domain/coach';
import { defaultCycleState } from '@/domain/cycles';
import { todayIso } from '@/domain/dates';
import { dayLabel } from '@/domain/planning';
import { CheckinHistory } from '@/features/checkin';
import { MonthCalendar } from '@/features/home';
import { Button, ConfirmDialog, ErrorNotice, Field, Icon, PageHeader, SectionTitle, Skeleton, StatTile, useToast, type IconName } from '@/ui';
import { athleteBase, forgetAthlete, useActiveLink } from './AthleteScope';
import { ReviewList } from './ReviewList';
import { useAthleteSummary } from './useAthleteSummary';
import styles from './Coach.module.css';

const NAV: { to: string; label: string; detail: string; icon: IconName }[] = [
  { to: '/program', label: 'Programme', detail: 'Ses séances et exercices, modifiables', icon: 'list' },
  { to: '/bilan', label: 'Bilan du bloc', detail: 'Progression du bloc en cours', icon: 'trend' },
  { to: '/records', label: 'Records', detail: 'Meilleures séries par exercice', icon: 'table' },
  { to: '/sommeil', label: 'Sommeil', detail: 'Nuits et siestes', icon: 'cloud' },
];

/** Notes privées du coach, enregistrées à la sortie du champ ; jamais visibles de l'athlète. */
function PrivateNotes({ athleteId }: { athleteId: string }) {
  const notes = useAthleteNotes(athleteId);
  if (notes.isPending) return <Skeleton height={90} />;
  if (notes.isError) return <ErrorNotice message="Notes privées indisponibles." onRetry={() => void notes.refetch()} />;
  return <NotesField key={notes.data} athleteId={athleteId} saved={notes.data} />;
}

function NotesField({ athleteId, saved }: { athleteId: string; saved: string }) {
  const toast = useToast();
  const save = useSaveAthleteNotes(athleteId);
  const [text, setText] = useState(saved);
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
  const cycleState = cycle.isSuccess ? (cycle.data ?? defaultCycleState(today)) : null;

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
            <Link to={`${base}/bilan`} className={styles.navLink}>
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
        {checkins.length === 0 ? (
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
          <SectionTitle id="athlete-review">Séances à commenter</SectionTitle>
          <ReviewList athleteId={athleteId} name={name} reviews={summary.toReview} />
        </section>
      )}

      {summary && summary.missed.length > 0 && (
        <section className={styles.section} aria-labelledby="athlete-missed">
          <SectionTitle id="athlete-missed">Séances manquées cette semaine</SectionTitle>
          <ul className={styles.list}>
            {summary.missed.map((o) => (
              <li key={o.day} className={styles.row}>
                <span className={styles.rowMain}>
                  <span className={styles.reviewKicker}>Séance prévue {dayLabel(o.date)} · cycle {o.code}</span>
                  <span className={styles.rowTitle}>{o.session.name}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section} aria-labelledby="athlete-data">
        <SectionTitle id="athlete-data">Son entraînement</SectionTitle>
        <nav className={styles.nav} aria-label="Écrans de l’athlète">
          {NAV.map((n) => (
            <Link key={n.to} to={`${base}${n.to}`} className={styles.navLink}>
              <Icon name={n.icon} size={18} />
              <span className={styles.rowMain}>
                <span>{n.label}</span>
                <span className={styles.navDetail}>{n.detail}</span>
              </span>
            </Link>
          ))}
        </nav>
      </section>

      {cycleState && perfs.data && <MonthCalendar perfs={perfs.data} cycleState={cycleState} today={today} title="Calendrier" />}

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
