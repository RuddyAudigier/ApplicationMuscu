import { useEffect, useId, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import { useSearchParams } from 'react-router';
import {
  useAppPath, useCheckins, useCoachLinks, useJournal, useMarkSeen, usePerformances, useSaveCheckin, useSeenSessions, useTracking,
  useViewer, retryFailed,
} from '@/data/queries';
import {
  CHECKIN_NEEDS, CHECKIN_TEXT, checkinKey, checkinWeek, emptyAnswers, missingAnswers, SHARE_LABELS, weekLabel, weekStats,
  type CheckinAnswers, type CheckinShare, type WeeklyCheckin,
} from '@/domain/checkin';
import { displayName, firstName } from '@/domain/coach';
import { isIsoDate, todayIso } from '@/domain/dates';
import { Button, EmptyState, ErrorNotice, Field, PageHeader, Pill, Skeleton, useToast, useGoBack } from '@/ui';
import { CheckinAnswersView, CheckinHistory, WeekSummary } from './CheckinParts';
import styles from './Checkin.module.css';

const Req = () => <span className={styles.required} aria-hidden="true"> *</span>;

/** Questionnaire de la semaine (repris de la fiche « Retour hebdomadaire » du coach). */
function CheckinForm({ week, initial, onSent }: { week: string; initial: CheckinAnswers; onSent: () => void }) {
  const save = useSaveCheckin();
  const toast = useToast();
  const id = useId();
  const [a, setA] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof CheckinAnswers>(key: K, value: CheckinAnswers[K]): void => {
    setA((prev) => ({ ...prev, [key]: value }));
  };
  const area = (key: keyof typeof CHECKIN_TEXT, required = false, hint?: string) => (
    <Field
      as="textarea"
      rows={3}
      label={`${CHECKIN_TEXT[key]}${required ? ' *' : ''}`}
      hint={hint}
      value={a[key]}
      onChange={(e) => { set(key, e.target.value); }}
    />
  );

  const submit = (e: SyntheticEvent): void => {
    e.preventDefault();
    const missing = missingAnswers(a);
    if (missing.length > 0) {
      setError(`Il manque : ${missing.join(', ')}.`);
      return;
    }
    setError(null);
    const checkin: WeeklyCheckin = { ...a, week, submittedAt: new Date().toISOString() };
    save.mutate(checkin, {
      onSuccess: () => {
        toast.show('Bilan envoyé à ton coach.', 'success');
        onSent();
      },
      onError: (err) => { setError(err.message); },
    });
  };

  return (
    <form className={styles.section} onSubmit={submit} noValidate>
      <fieldset className={styles.question}>
        <legend className={styles.legend}>Comment s’est passée ta semaine ?<Req /></legend>
        <div className={styles.scale} role="radiogroup" aria-label="Note de la semaine, de 1 à 10">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <Pill key={n} tone="accent" selected={a.score === n} onSelect={() => { set('score', n); }}>{n}</Pill>
          ))}
        </div>
        <div className={styles.scaleEnds} aria-hidden="true"><span>1 · très difficile</span><span>10 · excellente</span></div>
      </fieldset>
      {area('why')}
      {area('obstacle', false, 'Tu peux développer si nécessaire.')}

      <fieldset className={styles.question}>
        <legend className={styles.legend}>As-tu rempli le carnet de nutrition ?<Req /></legend>
        <div className={styles.pills} role="radiogroup" aria-label="Carnet de nutrition rempli">
          <Pill tone="accent" selected={a.nutrition === true} onSelect={() => { set('nutrition', true); }}>Oui</Pill>
          <Pill tone="accent" selected={a.nutrition === false} onSelect={() => { set('nutrition', false); }}>Non</Pill>
        </div>
      </fieldset>
      {area('victory', false, 'Performance, progression mentale, physique ou autre.')}

      <fieldset className={styles.question}>
        <legend className={styles.legend}>Tes besoins actuels pour progresser au mieux<Req /></legend>
        <div className={styles.pills}>
          {CHECKIN_NEEDS.map((need) => (
            <label key={need} className={styles.check}>
              <input
                type="checkbox"
                checked={a.needs.includes(need)}
                onChange={(e) => {
                  set('needs', e.target.checked ? [...a.needs, need] : a.needs.filter((n) => n !== need));
                }}
              />
              {need}
            </label>
          ))}
        </div>
        <Field label="Autre besoin" value={a.needsOther} onChange={(e) => { set('needsOther', e.target.value); }} />
      </fieldset>

      {area('goals', true, 'Essaie de t’en fixer 3 : performance, récup, mental ou autre.')}
      {area('visio', false, 'Suivis en visio seulement.')}
      {area('question', false, 'Entraînement, nutrition, récup, autre.')}
      {area('helps', true)}
      {area('adjust', true)}
      {area('improve', true, 'Ton coach progresse grâce à tes retours.')}

      <fieldset className={styles.question}>
        <legend className={styles.legend}>
          Ton coach peut-il partager anonymement une victoire ou une phrase de ton bilan sur ses réseaux ?
        </legend>
        <div className={styles.pills} role="radiogroup" aria-label="Partage sur les réseaux">
          {(Object.keys(SHARE_LABELS) as CheckinShare[]).map((k) => (
            <Pill key={k} tone="accent" selected={a.share === k} onSelect={() => { set('share', k); }}>{SHARE_LABELS[k]}</Pill>
          ))}
        </div>
      </fieldset>
      <Field label={CHECKIN_TEXT.finalWord} value={a.finalWord} onChange={(e) => { set('finalWord', e.target.value); }} />

      {error && <p id={`${id}-error`} className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <Button type="submit" variant="accent" size="lg" fullWidth icon="mail" loading={save.isPending}>
          Envoyer à mon coach
        </Button>
        <p className={styles.text}>* obligatoire. Ton coach le lit dès l’envoi ; tu pourras le corriger ensuite.</p>
      </div>
    </form>
  );
}

/**
 * `/bilan-semaine?semaine=AAAA-MM-JJ` : bilan d'une semaine.
 * Athlète : questionnaire (puis lecture, modifiable). Coach (espace d'un athlète) : lecture seule,
 * le bilan passe en « lu » à l'ouverture.
 */
export function CheckinScreen() {
  const appPath = useAppPath();
  const back = useGoBack(appPath('/'));
  const viewer = useViewer();
  const [params, setParams] = useSearchParams();
  const today = todayIso();
  const checkins = useCheckins();
  const perfs = usePerformances();
  const journal = useJournal();
  const links = useCoachLinks();
  const tracking = useTracking();
  const seen = useSeenSessions(viewer?.athleteId ?? '');
  const markSeen = useMarkSeen(viewer?.athleteId ?? '');
  /** Semaine dont le bilan envoyé est rouvert : une autre semaine s'affiche en lecture. */
  const [editing, setEditing] = useState<string | null>(null);

  const requested = params.get('semaine');
  const latest = checkins.data?.[0]?.week;
  const week = requested && isIsoDate(requested) ? requested : viewer ? (latest ?? checkinWeek(today)) : checkinWeek(today);
  const sent = checkins.data?.find((c) => c.week === week) ?? null;
  const stats = useMemo(
    () => (perfs.data && journal.data !== undefined ? weekStats(week, perfs.data, journal.data) : null),
    [week, perfs.data, journal.data],
  );
  const coach = links.data?.asAthlete.find((l) => l.status === 'active');

  // Coach : un bilan ouvert est lu.
  const key = checkinKey(week);
  const unread = viewer !== null && sent !== null && seen.data !== undefined && !seen.data.has(key);
  const { mutate: mark } = markSeen;
  /** Une seule tentative par semaine : un échec est retenté à la prochaine ouverture, pas en boucle. */
  const tried = useRef<string | null>(null);
  useEffect(() => {
    if (!unread || tried.current === key) return;
    tried.current = key;
    mark([key]);
  }, [unread, key, mark]);

  const others = (checkins.data ?? []).filter((c) => c.week !== week);
  const failed = [checkins, perfs, journal].filter((q) => q.isError);

  return (
    <div className={styles.screen}>
      <PageHeader title="Bilan de la semaine" compact onBack={back} />
      {failed.length > 0 && (
        <ErrorNotice
          message="Impossible de charger le bilan. Vérifie ta connexion puis réessaie."
          onRetry={retryFailed(...failed)}
        />
      )}
      {(!checkins.data || !stats) && failed.length === 0 && <Skeleton height={200} />}

      {checkins.data && stats && (
        <>
          <WeekSummary week={week} stats={stats} sleep={tracking.sleep} athlete={viewer ? firstName(viewer.athleteName) : undefined} />

          {viewer ? (
            sent ? <CheckinAnswersView checkin={sent} nutritionHref={appPath(`/nutrition?semaine=${week}`)} /> : (
              <EmptyState icon="calendar" title="Pas de bilan cette semaine" message={`${viewer.athleteName} n’a pas envoyé de bilan pour la semaine du ${weekLabel(week)}.`} />
            )
          ) : sent && editing !== week ? (
            <>
              <CheckinAnswersView checkin={sent} />
              <Button variant="secondary" icon="edit" onClick={() => { setEditing(week); }}>Modifier mon bilan</Button>
            </>
          ) : (
            <>
              <p className={styles.text}>
                {coach
                  ? `Ton bilan part directement à ${displayName(coach.coachName, coach.coachEmail)} : il le lit dans l’app dès l’envoi.`
                  : 'Tu n’as pas de coach pour l’instant : ton bilan reste dans ton historique.'}
              </p>
              <CheckinForm
                key={week}
                week={week}
                initial={sent ?? emptyAnswers()}
                onSent={() => {
                  setEditing(null);
                  setParams({ semaine: week }, { replace: true });
                }}
              />
            </>
          )}

          {others.length > 0 && (
            <section className={styles.section} aria-labelledby="checkin-history">
              <h2 id="checkin-history" className={styles.kicker}>Bilans précédents</h2>
              <CheckinHistory checkins={others} href={(w) => appPath(`/bilan-semaine?semaine=${w}`)} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
