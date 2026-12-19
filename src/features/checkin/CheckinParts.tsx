import { Link } from 'react-router';
import { CHECKIN_TEXT, SHARE_LABELS, weekLabel, type WeekStats, type WeeklyCheckin } from '@/domain/checkin';
import { isoToShortFr } from '@/domain/dates';
import { formatDecimal } from '@/domain/numbers';
import { plural } from '@/domain/text';
import { Icon, StatTile } from '@/ui';
import styles from './Checkin.module.css';

const hours = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${String(h)} h ${String(m).padStart(2, '0')}`;
};

/** Résumé de la semaine calculé par l'app : rien à recopier pour l'athlète. */
export function WeekSummary({ week, stats }: { week: string; stats: WeekStats }) {
  return (
    <section className={styles.summary} aria-label="Ta semaine en chiffres">
      <div className={styles.summaryHead}>
        <span className={styles.kicker}>La semaine en chiffres</span>
        <span className={styles.summaryWeek}>{weekLabel(week)}</span>
      </div>
      <div className={styles.stats}>
        <StatTile size="sm" tone="accent" value={stats.sessions.length} label={stats.sessions.length > 1 ? 'séances' : 'séance'} />
        <StatTile size="sm" value={stats.prs} label="PR" />
        <StatTile size="sm" value={stats.energy === null ? '—' : `${formatDecimal(Math.round(stats.energy * 10) / 10)}/10`} label="énergie moyenne" />
        <StatTile size="sm" value={stats.sleep === null ? '—' : hours(stats.sleep)} label="sommeil moyen" />
      </div>
      {stats.sessions.length > 0 && (
        <ul className={styles.sessions} aria-label="Séances faites">
          {stats.sessions.map((s) => (
            <li key={`${s.date}|${s.name}`} className={styles.sessionChip}>{s.name} · {isoToShortFr(s.date)}</li>
          ))}
        </ul>
      )}
      <p className={styles.text}>{plural(stats.series, 'série enregistrée', 'séries enregistrées')}.</p>
    </section>
  );
}

const Answer = ({ label, value }: { label: string; value: string }) => (
  <div className={styles.answer}>
    <dt>{label}</dt>
    <dd>{value.trim() ? value : <span className={styles.empty}>Pas de réponse</span>}</dd>
  </div>
);

/** Réponses d'un bilan envoyé, dans l'ordre du questionnaire. */
export function CheckinAnswersView({ checkin }: { checkin: WeeklyCheckin }) {
  const needs = [...checkin.needs, ...(checkin.needsOther.trim() ? [checkin.needsOther.trim()] : [])];
  return (
    <>
      <div className={styles.score}>
        <span className={styles.scoreValue}>{checkin.score}<small>/10</small></span>
        <span className={styles.scoreText}>
          <strong>Note de la semaine</strong>
          <span>Envoyé le {isoToShortFr(checkin.submittedAt.slice(0, 10))}</span>
        </span>
      </div>
      <dl className={styles.answers}>
        <Answer label={CHECKIN_TEXT.why} value={checkin.why} />
        <Answer label={CHECKIN_TEXT.obstacle} value={checkin.obstacle} />
        <Answer label="Carnet de nutrition rempli ?" value={checkin.nutrition === null ? '' : checkin.nutrition ? 'Oui' : 'Non'} />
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
