import { useCallback, useEffect, useId, useMemo, useState, type SyntheticEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  useCancelInvite, useCoachDemo, useCoachLinks, useCoachRole, useInviteAthlete, useSetCoachRole,
} from '@/data/queries';
import {
  agoLabel, displayName, inviteDaysLeft, MAX_PENDING_INVITES, normalizeEmail,
  type AthleteSummary, type CoachLink,
} from '@/domain/coach';
import { weekLabel } from '@/domain/checkin';
import { longDate, todayIso } from '@/domain/dates';
import { plural } from '@/domain/text';
import {
  Button, EmptyState, ErrorNotice, Field, Icon, PageHeader, SectionTitle, Skeleton, StatTile, useToast, type IconName,
} from '@/ui';
import { athleteBase, AthleteProvider, forgetAthlete } from './AthleteScope';
import { ReviewList } from './ReviewList';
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

/** Raccourcis vers les écrans de l'athlète les plus utiles au coach. */
const QUICK: { to: string; label: string; icon: IconName }[] = [
  { to: '/program', label: 'Programme', icon: 'list' },
  { to: '/bilan-semaine', label: 'Bilans', icon: 'book' },
  { to: '/nutrition', label: 'Nutrition', icon: 'image' },
];

/**
 * Carte d'un athlète : qui il est et où il en est (cycle, dernière séance), ce qui demande une action
 * (séances à commenter, manquées, bilan prêt), puis les raccourcis vers ses écrans.
 */
function AthleteCard({ link, onSummary }: { link: ActiveLink; onSummary: (athleteId: string, s: Entry) => void }) {
  const { summary, newCheckins, failed, retry } = useAthleteSummary(link.athleteId);
  const checkin = newCheckins[0];
  const today = todayIso();
  const name = displayName(link.athleteName, link.invitedEmail);
  const base = athleteBase(link.athleteId);
  const headingId = useId();
  useEffect(() => {
    if (summary) onSummary(link.athleteId, { summary, newCheckins: newCheckins.length });
  }, [summary, newCheckins.length, link.athleteId, onSummary]);
  if (failed) return <ErrorNotice message={`Données de ${name} indisponibles.`} onRetry={retry} />;

  return (
    <article className={styles.athlete} aria-labelledby={headingId}>
      <Link to={base} className={styles.athleteHead}>
        <span className={styles.athleteAvatar} aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <span className={styles.athleteId}>
          <span id={headingId} className={styles.athleteName}>{name}</span>
          <span className={styles.muted}>
            {!summary
              ? 'Chargement…'
              : summary.lastSession
                ? `Dernière séance ${agoLabel(summary.lastSession.date, today)}`
                : 'Aucune séance enregistrée'}
          </span>
        </span>
        {summary?.cycle && <span className={styles.cycle}>{summary.cycle} · sem. {summary.week}/{summary.weeks}</span>}
      </Link>

      {checkin && (
        <Link to={`${base}/bilan-semaine?semaine=${checkin.week}`} className={styles.checkinRow}>
          <Icon name="book" size={18} />
          <span className={styles.rowLink}>
            <span className={styles.rowTitle}>Bilan de la semaine reçu</span>
            <span className={styles.muted}>Semaine du {weekLabel(checkin.week)} · note {checkin.score}/10</span>
          </span>
          <Icon name="chevron" size={18} />
        </Link>
      )}

      {!summary ? (
        <Skeleton height={56} />
      ) : (
        <>
          {(summary.missed.length > 0 || summary.blockEnding || summary.blockPrs.length > 0) && (
            <span className={styles.tags}>
              {summary.missed.length > 0 && (
                <span className={styles.tag} data-tone="warn">
                  {plural(summary.missed.length, 'séance manquée', 'séances manquées')}
                </span>
              )}
              {summary.blockEnding && summary.daysLeft !== null && (
                <Link to={`${base}/bilan`} className={styles.tag} data-tone="warn">
                  {summary.daysLeft <= 1 ? 'Dernier jour du bloc' : `Fin du bloc dans ${String(summary.daysLeft)} j`} · bilan prêt
                </Link>
              )}
              {summary.blockPrs.length > 0 && (
                <span className={styles.tag}>{plural(summary.blockPrs.length, 'PR', 'PR')} ce bloc</span>
              )}
            </span>
          )}

          <hr className={styles.divider} />
          <ReviewList athleteId={link.athleteId} name={name} reviews={summary.toReview} limit={2} />
        </>
      )}

      <nav className={styles.quick} aria-label={`Écrans de ${name}`}>
        {QUICK.map((q) => (
          <Link key={q.to} to={`${base}${q.to}`} className={styles.quickLink}>
            <Icon name={q.icon} size={16} />
            {q.label}
          </Link>
        ))}
      </nav>
    </article>
  );
}

/** Résumé d'un athlète remonté à la vue d'ensemble. */
interface Entry { summary: AthleteSummary; newCheckins: number }

/**
 * Rang d'un athlète : d'abord celui qui attend un retour depuis le plus longtemps, puis un bilan
 * de la semaine à lire, puis les séances manquées.
 */
function priority(entry: Entry | undefined): [number, string, number] {
  if (!entry) return [3, '', 0];
  const oldest = entry.summary.toReview[0]?.date;
  if (oldest) return [0, oldest, 0];
  if (entry.newCheckins > 0) return [1, '', 0];
  return [2, '', -entry.summary.missed.length];
}

function compareAthletes(a: Entry | undefined, b: Entry | undefined): number {
  const [ra, da, ma] = priority(a);
  const [rb, db, mb] = priority(b);
  if (ra !== rb) return ra - rb;
  if (da !== db) return da < db ? -1 : 1;
  return ma - mb;
}

/** Vue d'ensemble : chiffres clés, puis une carte par athlète, le plus en attente en tête. */
function Overview({ links }: { links: ActiveLink[] }) {
  const [byAthlete, setByAthlete] = useState<Record<string, Entry>>({});
  const onSummary = useCallback((athleteId: string, entry: Entry) => {
    setByAthlete((prev) => {
      const old = prev[athleteId];
      return old?.summary === entry.summary && old.newCheckins === entry.newCheckins ? prev : { ...prev, [athleteId]: entry };
    });
  }, []);
  const sorted = useMemo(
    () => [...links].sort((a, b) => compareAthletes(byAthlete[a.athleteId], byAthlete[b.athleteId])),
    [links, byAthlete],
  );
  const toReview = links.reduce((n, l) => n + (byAthlete[l.athleteId]?.summary.toReview.length ?? 0), 0);
  const checkins = links.reduce((n, l) => n + (byAthlete[l.athleteId]?.newCheckins ?? 0), 0);
  const missed = links.reduce((n, l) => n + (byAthlete[l.athleteId]?.summary.missed.length ?? 0), 0);
  return (
    <>
      <div className={styles.stats}>
        <StatTile size="sm" tone="accent" value={toReview} label={toReview > 1 ? 'séances à commenter' : 'séance à commenter'} />
        <StatTile size="sm" value={checkins} label={checkins > 1 ? 'bilans à lire' : 'bilan à lire'} />
        <StatTile size="sm" value={missed} label={missed > 1 ? 'séances manquées' : 'séance manquée'} />
      </div>
      <section className={styles.section} aria-labelledby="coach-athletes">
        <div>
          <SectionTitle id="coach-athletes">Mes athlètes</SectionTitle>
          <p className={styles.help}>Celui qui attend un retour depuis le plus longtemps en tête.</p>
        </div>
        <ul className={styles.list}>
          {sorted.map((link) => (
            <li key={link.id}>
              <AthleteProvider link={link}>
                <AthleteCard link={link} onSummary={onSummary} />
              </AthleteProvider>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Raccourcis de la démo locale. */
function DemoTools() {
  const demo = useCoachDemo();
  const links = useCoachLinks();
  const client = useQueryClient();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  if (!demo) return null;
  const load = async (): Promise<void> => {
    setLoading(true);
    try {
      for (const l of links.data?.asCoach ?? []) if (l.athleteId) forgetAthlete(l.athleteId);
      await demo.addAthletes();
      await client.invalidateQueries({ queryKey: ['coach'] });
      toast.show('Équipe de démo chargée : 10 athlètes.', 'success');
    } finally {
      setLoading(false);
    }
  };
  return (
    <section className={styles.section} aria-labelledby="coach-demo">
      <SectionTitle id="coach-demo">Démo</SectionTitle>
      <p className={styles.text}>
        Dix athlètes fictifs, 3 à 4 séances par semaine sur six semaines, avec des profils variés (fin de bloc, débutant,
        inactif, douleur, stagnation…). Recharger remet tout à aujourd’hui.
      </p>
      <Button variant="secondary" icon="team" loading={loading} onClick={() => void load()}>
        Charger l’équipe de démo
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
  const role = useCoachRole();
  const links = useCoachLinks();
  const asCoach = links.data?.asCoach ?? [];
  const active = asCoach.filter(isActive);
  const pending = asCoach.filter((l) => l.status === 'pending');

  return (
    <div className={styles.screen}>
      <div>
        <PageHeader title="Coach" />
        {active.length > 0 && <p className={styles.help}>{longDate(todayIso())} · {plural(active.length, 'athlète', 'athlètes')}</p>}
      </div>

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

      {role.isSuccess && links.isSuccess && !role.data && active.length === 0 && (
        <>
          <BecomeCoach />
          <DemoTools />
        </>
      )}

      {role.isSuccess && links.isSuccess && (role.data || active.length > 0) && (
        <>
          {active.length > 0 && <Overview links={active} />}

          {active.length === 0 && (
            <EmptyState
              icon="team"
              title="Aucun athlète pour l’instant"
              message="Invite un athlète avec l’e-mail de son compte : il accepte dans son app, et ses séances arrivent ici."
            />
          )}

          <section className={styles.section} aria-labelledby="coach-invite">
            <SectionTitle id="coach-invite">Inviter un athlète</SectionTitle>
            <InviteForm pending={pending.length} />
            {pending.length > 0 && (
              <>
                <h3 className={styles.kicker}>Invitations en attente</h3>
                <ul className={styles.list} aria-label="Invitations en attente">
                  {pending.map((l) => <PendingRow key={l.id} link={l} />)}
                </ul>
              </>
            )}
          </section>

          <DemoTools />

          <p className={styles.note}>
            <Icon name="lock" size={14} />
            <span>
              Tu vois l’entraînement, le journal, les captures nutrition et le sommeil (s’il est suivi) de tes athlètes, avec leur accord. Tu peux modifier leur programme ;
              pas leurs séries ni leur journal.
            </span>
          </p>
        </>
      )}
    </div>
  );
}
