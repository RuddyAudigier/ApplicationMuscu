import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAdvice, useAppPath, useCycleState, useJournal, useViewer } from '@/data/queries';
import { defaultCycleState } from '@/domain/cycles';
import { todayIso } from '@/domain/dates';
import { nightBars, periodLabel, sleepPeriods, sleepStats, sleepSummaryText } from '@/domain/sleep';
import { shareFile, shareText } from '@/platform/share';
import { renderSleepImage } from '@/platform/sleepImage';
import { Button, ErrorNotice, Field, PageHeader, SectionTitle, Skeleton, StatTile, useToast } from '@/ui';
import { sleepFileName, sleepImageModel, statLines, statTiles } from './format';
import { SleepChart } from './SleepChart';
import styles from './Sleep.module.css';

/** Bilan sommeil d'une semaine (lundi → dimanche) : envoi au coach en image ou en texte. */
export function SleepReviewScreen() {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  // Espace coach : mêmes partages, libellés neutres (le coach n'envoie pas à lui-même).
  const viewer = useViewer();
  const appPath = useAppPath();
  const dialogTitle = viewer ? 'Partager le bilan sommeil' : 'Envoyer au coach';
  const [params] = useSearchParams();
  const today = todayIso();
  const cycleQuery = useCycleState();
  const journal = useJournal();
  const advice = useAdvice();

  const cycleState = cycleQuery.isSuccess ? (cycleQuery.data ?? defaultCycleState(today)) : null;
  // Bloc (A/B) de chaque semaine : simple libellé, le bilan ne l'attend pas en cas d'erreur.
  const cycleSettled = !cycleQuery.isPending;
  const periods = useMemo(() => (cycleSettled ? sleepPeriods(cycleState, today) : []), [cycleSettled, cycleState, today]);
  const [selected, setSelected] = useState<string | null>(params.get('debut'));
  // Par défaut : la dernière période terminée (sinon celle en cours).
  const index = Math.max(0, periods.findIndex((p) => p.start === selected));
  const fallback = periods.findIndex((p) => !p.inProgress);
  const i = selected !== null && periods.some((p) => p.start === selected) ? index : Math.max(0, fallback);
  const period = periods[i] ?? null;
  const previous = periods[i + 1] ?? null;
  const [sending, setSending] = useState<'image' | 'text' | null>(null);

  const sleep = journal.data?.sleep ?? {};
  const naps = journal.data?.naps ?? {};
  const coach = advice.data?.sleep ?? '';
  const stats = period ? sleepStats(sleep, naps, period.start, period.end, today) : null;
  const prevStats = previous ? sleepStats(sleep, naps, previous.start, previous.end, today) : null;
  const lastDay = period ? (period.end < today ? period.end : today) : today;
  const bars = period ? nightBars(sleep, naps, period.start, lastDay) : [];
  const failed = [journal].filter((q) => q.isError);

  const sendImage = async (): Promise<void> => {
    if (!period || !stats) return;
    setSending('image');
    try {
      let file: File;
      try {
        const blob = await renderSleepImage(sleepImageModel(period, stats, prevStats, bars, coach));
        file = new File([blob], sleepFileName(period), { type: 'image/png' });
      } catch {
        toast.show('Impossible de générer l’image. Réessaie dans un instant.', 'error');
        return;
      }
      try {
        const result = await shareFile(file, {
          title: 'Bilan sommeil de la semaine',
          text: `Bilan sommeil ${periodLabel(period)}.`,
          dialogTitle,
        });
        if (result === 'shared') toast.show('Bilan sommeil partagé.', 'success');
        else if (result === 'downloaded') toast.show(`Image téléchargée : ${file.name}`, 'success');
      } catch {
        toast.show('Le partage de l’image a échoué : elle n’a pas été envoyée. Réessaie dans un instant.', 'error');
      }
    } finally {
      setSending(null);
    }
  };

  const sendText = async (): Promise<void> => {
    if (!period || !stats) return;
    setSending('text');
    try {
      const text = sleepSummaryText(periodLabel(period), stats, prevStats, coach);
      const result = await shareText(text, { title: 'Bilan sommeil de la semaine', dialogTitle });
      if (result === 'shared') toast.show('Bilan sommeil partagé.', 'success');
      else if (result === 'copied') {
        toast.show(viewer ? 'Texte copié.' : 'Texte copié : colle-le dans ta conversation avec le coach.', 'success');
      }
      else if (result === 'unavailable') toast.show('Partage indisponible sur cet appareil.', 'error');
    } finally {
      setSending(null);
    }
  };

  return (
    <div className={styles.screen}>
      <PageHeader
        title="Bilan sommeil"
        onBack={() => {
          if (location.key === 'default') void navigate(appPath('/sommeil'));
          else void navigate(-1);
        }}
      />

      {failed.length > 0 && (
        <ErrorNotice
          message="Impossible de charger le bilan sommeil. Vérifie ta connexion puis réessaie."
          onRetry={() => {
            for (const q of failed) void q.refetch();
          }}
        />
      )}

      {failed.length === 0 && (!period || !journal.isSuccess) && (
        <div aria-busy="true" className={styles.section}>
          <span className="visually-hidden">Chargement du bilan sommeil…</span>
          <Skeleton height={44} />
          <Skeleton height={160} />
        </div>
      )}

      {period && stats && journal.isSuccess && (
        <>
          <Field
            as="select"
            label="Semaine"
            value={period.start}
            onChange={(e) => {
              setSelected(e.target.value);
            }}
          >
            {periods.map((p) => (
              <option key={p.start} value={p.start}>
                {periodLabel(p)}{p.inProgress ? ' (en cours)' : ''}
              </option>
            ))}
          </Field>

          <div className={styles.stats}>
            {statTiles(stats).map((t) => (
              <StatTile key={t.label} size="sm" tone={t.accent ? 'accent' : 'default'} value={t.value} label={t.label} />
            ))}
          </div>

          <dl className={styles.lines}>
            {statLines(stats, prevStats).map((l) => (
              <div key={l.label} className={styles.lineRow}>
                <dt>{l.label}</dt>
                <dd>{l.value}</dd>
              </div>
            ))}
          </dl>

          <section className={styles.section} aria-labelledby="review-nights">
            <SectionTitle id="review-nights">Nuits de la période</SectionTitle>
            <SleepChart bars={bars} sleep={sleep} label={`Nuits ${periodLabel(period)}`} />
          </section>

          {coach.trim() !== '' && (
            <section className={styles.section} aria-labelledby="review-advice">
              <SectionTitle id="review-advice">Consignes du coach</SectionTitle>
              <p className={styles.advice}>{coach}</p>
            </section>
          )}

          <div className={styles.actions}>
            <Button
              variant="accent"
              size="lg"
              fullWidth
              icon="share"
              loading={sending === 'image'}
              disabled={sending !== null}
              onClick={() => void sendImage()}
            >
              {viewer ? 'Partager l’image' : 'Envoyer l’image au coach'}
            </Button>
            <Button
              variant="secondary"
              fullWidth
              loading={sending === 'text'}
              disabled={sending !== null}
              onClick={() => void sendText()}
            >
              {viewer ? 'Partager en texte' : 'Envoyer en texte'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
