import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { CHECKIN_TEXT, SHARE_LABELS, weekLabel, type WeekStats, type WeeklyCheckin } from '@/domain/checkin';
import { isoToShortFr, todayIso } from '@/domain/dates';
import { formatDecimal } from '@/domain/numbers';
import { WEEKDAYS, weekdayOf } from '@/domain/planning';
import { plural } from '@/domain/text';
import { Icon, StatTile } from '@/ui';
import styles from './Checkin.module.css';

const hours = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${String(h)} h ${String(m).padStart(2, '0')}`;
};

/** Résumé de la semaine calculé par l'app : rien à recopier pour l'athlète. */
export function WeekSummary({ week, stats, sleep, athlete }: {
  week: string;
  stats: WeekStats;
  /** Sommeil suivi : sinon les séries prennent sa place. */
  sleep: boolean;
  /** Prénom de l'athlète quand c'est le coach qui lit. */
  athlete?: string;
}) {
  return (
    <section className={styles.summary} aria-label={athlete ? 'La semaine en chiffres' : 'Ta semaine en chiffres'}>
      <div className={styles.summaryHead}>
        <span className={styles.kicker}>{athlete ? 'La semaine en chiffres' : 'Ta semaine en chiffres'}</span>
        <span className={styles.summaryWeek}>{weekLabel(week)}</span>
      </div>
      <div className={styles.stats}>
        <StatTile size="sm" tone="accent" value={stats.sessions.length} label={stats.sessions.length > 1 ? 'séances' : 'séance'} />
        <StatTile size="sm" value={stats.prs} label="PR" />
        <StatTile size="sm" value={stats.energy === null ? '—' : `${formatDecimal(Math.round(stats.energy * 10) / 10)}/10`} label="énergie moyenne" />
        {sleep
          ? <StatTile size="sm" value={stats.sleep === null ? '—' : hours(stats.sleep)} label="sommeil moyen" />
          : <StatTile size="sm" value={stats.series} label={stats.series > 1 ? 'séries' : 'série'} />}
      </div>
      {!sleep && (
        <p className={styles.text}>
          {athlete ? `Sommeil non suivi par ${athlete}.` : 'Sommeil non suivi : active-le dans Réglages si tu veux l’ajouter.'}
        </p>
      )}
      {stats.sessions.length > 0 && (
        <ul className={styles.sessions} aria-label="Séances faites">
          {stats.sessions.map((s) => (
            <li key={`${s.date}|${s.name}`} className={styles.sessionChip}>{s.name} · {isoToShortFr(s.date)}</li>
          ))}
        </ul>
      )}
      {sleep && <p className={styles.text}>{plural(stats.series, 'série enregistrée', 'séries enregistrées')}.</p>}
    </section>
  );
}

/** « samedi 19/12 à 20 h 14 » (heure de l'appareil). */
function sentLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = todayIso(d);
  return `${(WEEKDAYS[weekdayOf(day)] ?? '').toLowerCase()} ${isoToShortFr(day)} à ${String(d.getHours())} h ${String(d.getMinutes()).padStart(2, '0')}`;
}

const Answer = ({ label, value, children }: { label: string; value: string; children?: ReactNode }) => (
  <div className={styles.answer}>
    <dt>{label}</dt>
    <dd>{value.trim() ? value : <span className={styles.empty}>Pas de réponse</span>}{children}</dd>
  </div>
);

/** Réponses d'un bilan envoyé, dans l'ordre du questionnaire. `nutritionHref` (coach) : captures de la semaine. */
export function CheckinAnswersView({ checkin, nutritionHref }: { checkin: WeeklyCheckin; nutritionHref?: string }) {
  const needs = [...checkin.needs, ...(checkin.needsOther.trim() ? [checkin.needsOther.trim()] : [])];
  return (
    <>
      <div className={styles.score}>
        <span className={styles.scoreValue}>{checkin.score}<small>/10</small></span>
        <span className={styles.scoreText}>
          <strong>Note de la semaine</strong>
          <span>Envoyé {sentLabel(checkin.submittedAt)}</span>
        </span>
      </div>
      <dl className={styles.answers}>
        <Answer label={CHECKIN_TEXT.why} value={checkin.why} />
        <Answer label={CHECKIN_TEXT.obstacle} value={checkin.obstacle} />
        <Answer label="Carnet de nutrition rempli ?" value={checkin.nutrition === null ? '' : checkin.nutrition ? 'Oui' : 'Non'}>
          {nutritionHref && <Link to={nutritionHref} className={styles.answerLink}>Voir ses captures nutrition de la semaine →</Link>}
        </Answer>
        <Answer label={CHECKIN_TEXT.victory} value={checkin.victory} />
        <Answer label="Ses besoins pour progresser" value={needs.join(' · ')} />
        <Answer label={CHECKIN_TEXT.goals} value={checkin.goals} />
        <Answer label={CHECKIN_TEXT.visio} value={checkin.visio} />
        <Answer label={CHECKIN_TEXT.question} value={checkin.question} />
        <Answer label={CHECKIN_TEXT.helps} value={checkin.helps} />
        <Answer label={CHECKIN_TEXT.adjust} value={checkin.adjust} />
        <Answer label={CHECKIN_TEXT.improve} value={checkin.improve} />
        <Answer label="Partage sur les réseaux" value={checkin.share ? SHARE_LABELS[checkin.share] : ''} />
        <Answer label={CHECKIN_TEXT.finalWord} value={checkin.finalWord} />
      </dl>
    </>
  );
}

/** Bilans envoyés, du plus récent au plus ancien ; `fresh` : clés pas encore lues par le coach. */
export function CheckinHistory({ checkins, href, isNew }: {
  checkins: WeeklyCheckin[];
  href: (week: string) => string;
  isNew?: (week: string) => boolean;
}) {
  return (
    <ul className={styles.history}>
      {checkins.map((c) => (
        <li key={c.week}>
          <Link to={href(c.week)} className={styles.historyLink}>
            <span>
              Semaine du {weekLabel(c.week)}
              {isNew?.(c.week) && <strong className={styles.required}> · nouveau</strong>}
            </span>
            <span className={styles.historyScore}>{c.score}/10 <Icon name="chevron" size={16} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
