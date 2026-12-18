import { useCallback, useEffect, useMemo, useState, type SyntheticEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  useCancelInvite, useCoachDemo, useCoachLinks, useCoachRole, useInviteAthlete, useMarkSeen, useSetCoachRole,
} from '@/data/queries';
import {
  agoLabel, displayName, inviteDaysLeft, MAX_PENDING_INVITES, normalizeEmail, REVIEW_WINDOW_DAYS,
  type AthleteSummary, type CoachLink, type DoneSession,
} from '@/domain/coach';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { plural } from '@/domain/text';
import { Button, EmptyState, ErrorNotice, Field, Icon, IconButton, PageHeader, SectionTitle, Skeleton, StatTile, useToast } from '@/ui';
import { athleteBase, AthleteProvider } from './AthleteScope';
import { useAthleteSummary } from './useAthleteSummary';
import styles from './Coach.module.css';

type ActiveLink = CoachLink & { athleteId: string };
const isActive = (l: CoachLink): l is ActiveLink => l.status === 'active' && l.athleteId !== null;
const errorText = (e: unknown): string => (e instanceof Error ? e.message : 'Erreur inattendue.');

/** Inviter un athlète par l'e-mail de son compte. */
function InviteForm({ pending }: { pending: number }) {
  const toast = useToast();
  const invite = useInviteAthlete();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const full = pending >= MAX_PENDING_INVITES;

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    const value = normalizeEmail(email);
    if (!value) {
      setError('Saisis une adresse e-mail valide.');
      return;
    }
    setError(undefined);
    invite.mutate(value, {
      onSuccess: () => {
        setEmail('');
        toast.show('Invitation envoyée : l’athlète la verra à la prochaine ouverture de l’app (valable 14 jours).', 'success');
      },
      onError: (err) => { setError(errorText(err)); },
    });
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field
        label="E-mail du compte de l’athlète"
        type="email"
        autoComplete="off"
        inputMode="email"
        value={email}
        error={error}
        hint={full ? `${String(MAX_PENDING_INVITES)} invitations en attente au maximum.` : 'L’athlète doit accepter dans son app.'}
        onChange={(e) => { setEmail(e.target.value); }}
      />
      <Button type="submit" variant="accent" icon="mail" loading={invite.isPending} disabled={full}>
        Inviter
      </Button>
    </form>
  );
}

/** Invitation envoyée, en attente de réponse. */
function PendingRow({ link }: { link: CoachLink }) {
  const toast = useToast();
  const cancel = useCancelInvite();
  const days = inviteDaysLeft(link, new Date());
  return (
    <li className={styles.row}>
      <span className={styles.rowMain}>
        <span className={styles.rowTitle}>{link.invitedEmail}</span>
        <span className={styles.muted}>En attente · expire dans {plural(days, 'jour', 'jours')}</span>
      </span>
      <Button
        variant="ghost"
        loading={cancel.isPending}
        onClick={() => {
          cancel.mutate(link.id, { onError: (err) => { toast.show(errorText(err), 'error'); } });
        }}
      >
        Annuler
      </Button>
    </li>
  );
}

/** Carte d'un athlète : cycle, dernière séance, PR du bloc, séances manquées et à commenter, fin de bloc. */
function AthleteCard({ link }: { link: ActiveLink }) {
  const { summary, failed, retry } = useAthleteSummary(link.athleteId);
  const today = todayIso();
  const name = displayName(link.athleteName, link.invitedEmail);
  if (failed) return <ErrorNotice message={`Données de ${name} indisponibles.`} onRetry={retry} />;
  return (
    <Link to={athleteBase(link.athleteId)} className={styles.athlete}>
      <span className={styles.athleteHead}>
        <span className={styles.athleteName}>{name}</span>
        {summary?.cycle && (
          <span className={styles.cycle}>
            {summary.cycle} · sem. {summary.week}/{summary.weeks}
          </span>
        )}
      </span>
      {!summary ? (
        <Skeleton height={40} />
      ) : (
        <>
          <span className={styles.muted}>
            {summary.lastSession
              ? `Dernière séance : ${summary.lastSession.sessionName}, ${agoLabel(summary.lastSession.date, today)}`
              : 'Aucune séance enregistrée'}
            {' · '}
            {plural(summary.blockPrs.length, 'PR', 'PR')} ce bloc
          </span>
          <span className={styles.tags}>
            {summary.toReview.length > 0 && (
              <span className={styles.tag} data-tone="accent">{plural(summary.toReview.length, 'séance à voir', 'séances à voir')}</span>
            )}
            {summary.missed.length > 0 && (
              <span className={styles.tag} data-tone="warn">{plural(summary.missed.length, 'séance manquée', 'séances manquées')}</span>
            )}
            {summary.blockEnding && summary.daysLeft !== null && (
              <span className={styles.tag}>
                {summary.daysLeft <= 1 ? 'Dernier jour du bloc' : `Fin du bloc dans ${String(summary.daysLeft)} j`} · bilan prêt
              </span>
            )}
          </span>
        </>
      )}
    </Link>
  );
}

interface InboxItem { link: ActiveLink; session: DoneSession }

/** Remonte le résumé d'un athlète vers la vue d'ensemble (chiffres et boîte de réception communs). */
function SummaryFeed({ link, onSummary }: { link: ActiveLink; onSummary: (athleteId: string, s: AthleteSummary) => void }) {
  const { summary } = useAthleteSummary(link.athleteId);
  useEffect(() => {
    if (summary) onSummary(link.athleteId, summary);
  }, [summary, link.athleteId, onSummary]);
  return null;
}

/** Une séance à voir : ouvrir son compte rendu, ou la marquer vue. */
function InboxRow({ item }: { item: InboxItem }) {
  const toast = useToast();
  const mark = useMarkSeen(item.link.athleteId);
  const { session, link } = item;
  const href = `${athleteBase(link.athleteId)}/report?date=${session.date}&seance=${encodeURIComponent(session.sessionName)}`;
  return (
    <li className={styles.row}>
      <Link to={href} className={styles.rowLink}>
        <span className={styles.rowTitle}>{session.sessionName}</span>
        <span className={styles.muted}>
          {displayName(link.athleteName, link.invitedEmail)} · {isoToShortFr(session.date)} · {plural(session.series, 'série', 'séries')}
        </span>
      </Link>
      <IconButton
        icon="check"
        variant="surface"
        label={`Marquer ${session.sessionName} du ${isoToShortFr(session.date)} comme vue`}
        disabled={mark.isPending}
        onClick={() => {
          mark.mutate([session.key], { onError: () => { toast.show('Non enregistré : vérifie ta connexion.', 'error'); } });
        }}
      />
    </li>
  );
}

/** Vue d'ensemble : chiffres clés de tous les athlètes, puis séances à commenter, les plus anciennes d'abord. */
function Overview({ links }: { links: ActiveLink[] }) {
  const [byAthlete, setByAthlete] = useState<Record<string, AthleteSummary>>({});
  const onSummary = useCallback((athleteId: string, summary: AthleteSummary) => {
    setByAthlete((prev) => (prev[athleteId] === summary ? prev : { ...prev, [athleteId]: summary }));
  }, []);
  const items = useMemo(
    () => links
      .flatMap((link) => (byAthlete[link.athleteId]?.toReview ?? []).map((session) => ({ link, session })))
      .sort((a, b) => (a.session.date < b.session.date ? -1 : a.session.date > b.session.date ? 1 : 0)),
    [links, byAthlete],
  );
  const missed = links.reduce((n, l) => n + (byAthlete[l.athleteId]?.missed.length ?? 0), 0);
  return (
    <>
      {links.map((link) => (
        <AthleteProvider key={link.athleteId} link={link}>
          <SummaryFeed link={link} onSummary={onSummary} />
        </AthleteProvider>
      ))}
      <div className={styles.stats}>
        <StatTile size="sm" tone="accent" value={items.length} label="à commenter" />
        <StatTile size="sm" value={links.length} label={links.length > 1 ? 'athlètes' : 'athlète'} />
        <StatTile size="sm" value={missed} label={missed > 1 ? 'manquées' : 'manquée'} />
      </div>
      <section className={styles.section} aria-labelledby="coach-inbox">
        <SectionTitle id="coach-inbox">Séances à commenter</SectionTitle>
        {items.length === 0 ? (
          <p className={styles.text}>Tout est vu sur les {REVIEW_WINDOW_DAYS} derniers jours.</p>
        ) : (
          <ul className={styles.list}>
            {items.map((item) => <InboxRow key={`${item.link.athleteId}|${item.session.key}`} item={item} />)}
          </ul>
        )}
      </section>
    </>
  );
}

/** Raccourcis de la démo locale. */
function DemoTools() {
  const demo = useCoachDemo();
  const links = useCoachLinks();
  const toast = useToast();
  if (!demo) return null;
  return (
    <section className={styles.section} aria-labelledby="coach-demo">
      <SectionTitle id="coach-demo">Démo</SectionTitle>
      <p className={styles.text}>En démo, aucun autre appareil : ajoute Léa, une athlète fictive avec trois semaines de données.</p>
      <Button
        variant="secondary"
        icon="plus"
        onClick={() => {
          void demo.addAthlete().then(() => links.refetch()).then(() => { toast.show('Léa ajoutée.', 'success'); });
        }}
      >
        Ajouter l’athlète de démo
      </Button>
    </section>
  );
}

/** Active le rôle coach (aussi dans Réglages, Coach). */
function BecomeCoach() {
  const toast = useToast();
  const setRole = useSetCoachRole();
  return (
    <EmptyState
      icon="user"
      title="Tu n’es pas encore coach"
      message="Active le rôle coach pour inviter des athlètes et suivre leurs séances. Ton propre entraînement ne change pas."
      action={
        <Button
          variant="accent"
          loading={setRole.isPending}
          onClick={() => { setRole.mutate(true, { onError: (err) => { toast.show(errorText(err), 'error'); } }); }}
        >
          Je suis coach
        </Button>
      }
    />
  );
}

/** `/coach` : tableau de bord du coach (athlètes, séances à commenter, invitations). */
export function CoachDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const role = useCoachRole();
  const links = useCoachLinks();
  const asCoach = links.data?.asCoach ?? [];
  const active = asCoach.filter(isActive);
  const pending = asCoach.filter((l) => l.status === 'pending');

  return (
    <div className={styles.screen}>
      <PageHeader
        title="Espace coach"
        onBack={() => {
          if (location.key === 'default') void navigate('/');
          else void navigate(-1);
        }}
      />

      {(role.isPending || links.isPending) && <Skeleton height={160} />}
      {(role.isError || links.isError) && (
        <ErrorNotice
          message="Impossible de charger l’espace coach. Vérifie ta connexion puis réessaie."
          onRetry={() => {
            void role.refetch();
            void links.refetch();
          }}
        />
      )}

      {role.isSuccess && links.isSuccess && !role.data && active.length === 0 && <BecomeCoach />}

      {role.isSuccess && links.isSuccess && (role.data || active.length > 0) && (
        <>
          {active.length > 0 && <Overview links={active} />}

          <section className={styles.section} aria-labelledby="coach-athletes">
            <SectionTitle id="coach-athletes">Mes athlètes</SectionTitle>
            {active.length === 0 ? (
              <p className={styles.text}>Aucun athlète pour l’instant. Invite-en un avec l’e-mail de son compte.</p>
            ) : (
              <ul className={styles.list}>
                {active.map((link) => (
                  <li key={link.id}>
                    <AthleteProvider link={link}>
                      <AthleteCard link={link} />
                    </AthleteProvider>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="coach-invite">
            <SectionTitle id="coach-invite">Inviter un athlète</SectionTitle>
            <InviteForm pending={pending.length} />
            {pending.length > 0 && (
              <ul className={styles.list} aria-label="Invitations en attente">
                {pending.map((l) => <PendingRow key={l.id} link={l} />)}
              </ul>
            )}
          </section>

          <DemoTools />

          <p className={styles.note}>
            <Icon name="lock" size={14} />
            <span>
              Tu vois tout l’entraînement, le journal et le sommeil de tes athlètes, avec leur accord. Tu peux modifier leur programme ;
              pas leurs séries ni leur journal.
            </span>
          </p>
        </>
      )}
    </div>
  );
}
