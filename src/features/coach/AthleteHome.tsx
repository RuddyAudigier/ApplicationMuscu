import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAthleteNotes, useCycleState, useEndCoachLink, useMarkSeen, usePerformances, useSaveAthleteNotes } from '@/data/queries';
import { agoLabel, displayName, type DoneSession } from '@/domain/coach';
import { defaultCycleState } from '@/domain/cycles';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { dayLabel } from '@/domain/planning';
import { plural } from '@/domain/text';
import { MonthCalendar } from '@/features/home';
import { Button, ConfirmDialog, ErrorNotice, Field, Icon, IconButton, PageHeader, SectionTitle, Skeleton, StatTile, useToast, type IconName } from '@/ui';
import { athleteBase, forgetAthlete, useActiveLink } from './AthleteScope';
import { useAthleteSummary } from './useAthleteSummary';
import styles from './Coach.module.css';

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/program', label: 'Programme', icon: 'list' },
  { to: '/bilan', label: 'Bilan du bloc', icon: 'trend' },
  { to: '/records', label: 'Records', icon: 'table' },
  { to: '/sommeil', label: 'Sommeil', icon: 'cloud' },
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

function ReviewRow({ athleteId, session }: { athleteId: string; session: DoneSession }) {
  const toast = useToast();
  const mark = useMarkSeen(athleteId);
  return (
    <li className={styles.row}>
      <Link
        to={`${athleteBase(athleteId)}/report?date=${session.date}&seance=${encodeURIComponent(session.sessionName)}`}
        className={styles.rowLink}
      >
        <span className={styles.rowTitle}>{session.sessionName}</span>
        <span className={styles.muted}>{isoToShortFr(session.date)} · {plural(session.series, 'série', 'séries')}</span>
      </Link>
      <IconButton
        icon="check"
        variant="surface"
        label={`Marquer ${session.sessionName} du ${isoToShortFr(session.date)} comme vue`}
        disabled={mark.isPending}
        onClick={() => { mark.mutate([session.key], { onError: () => { toast.show('Non enregistré : vérifie ta connexion.', 'error'); } }); }}
      />
    </li>
  );
}

/** Accueil de l'espace d'un athlète : résumé, accès aux écrans, séances à voir, calendrier, notes, fin du lien. */
export function AthleteHome() {
  const { athleteId = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const today = todayIso();
  const { link } = useActiveLink(athleteId);
  const { summary, failed, retry } = useAthleteSummary(athleteId);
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

      <nav className={styles.nav} aria-label="Écrans de l’athlète">
        {NAV.map((n) => (
          <Link key={n.to} to={`${base}${n.to}`} className={styles.navLink}>
            <Icon name={n.icon} size={18} />
            {n.label}
          </Link>
        ))}
      </nav>

      {summary && summary.missed.length > 0 && (
        <section className={styles.section} aria-labelledby="athlete-missed">
          <SectionTitle id="athlete-missed">Séances manquées cette semaine</SectionTitle>
          <ul className={styles.list}>
            {summary.missed.map((o) => (
              <li key={o.day} className={styles.row}>
                <span className={styles.rowMain}>
                  <span className={styles.rowTitle}>{o.code} : {o.session.name}</span>
                  <span className={styles.muted}>Prévue {dayLabel(o.date)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary && (
        <section className={styles.section} aria-labelledby="athlete-review">
          <SectionTitle id="athlete-review">Séances à commenter</SectionTitle>
          {summary.toReview.length === 0 ? (
            <p className={styles.text}>Tout est vu.</p>
          ) : (
            <ul className={styles.list}>
              {summary.toReview.map((s) => <ReviewRow key={s.key} athleteId={athleteId} session={s} />)}
            </ul>
          )}
        </section>
      )}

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
