import { useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  useAddCaptures, useAppPath, useCaptures, useCheckins, useCoachLinks, useJournal, useRemoveCapture, useTracking, useViewer,
  type CoachViewer,
} from '@/data/queries';
import { weekLabel } from '@/domain/checkin';
import { displayName, firstName } from '@/domain/coach';
import { todayIso } from '@/domain/dates';
import type { IsoDate } from '@/domain/model';
import { captureDays, type NutritionCapture } from '@/domain/nutrition';
import { addDays, mondayOf } from '@/domain/planning';
import { plural } from '@/domain/text';
import { compressImage } from '@/platform/compressImage';
import { Button, EmptyState, ErrorNotice, Icon, IconButton, PageHeader, Skeleton, useConfirm, useToast } from '@/ui';
import { CaptureDays } from './CaptureDays';
import styles from './Nutrition.module.css';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const LOAD_ERROR = 'Impossible de charger les captures. Vérifie ta connexion puis réessaie.';
/** Jours affichés d'abord, puis ajoutés à chaque « Voir les jours précédents ». */
const DAYS_STEP = 7;

/** `/nutrition` : captures jour par jour ; l'athlète les ajoute, son coach (espace d'un athlète) les regarde. */
export function NutritionScreen() {
  const viewer = useViewer();
  const navigate = useNavigate();
  const location = useLocation();
  const appPath = useAppPath();
  const back = (): void => {
    if (location.key !== 'default') void navigate(-1);
    else void navigate(appPath('/'));
  };
  return viewer ? <CoachNutrition viewer={viewer} onBack={back} /> : <AthleteNutrition onBack={back} />;
}

/** Coach : une semaine à la fois, lecture seule. */
function CoachNutrition({ viewer, onBack }: { viewer: CoachViewer; onBack: () => void }) {
  const [params, setParams] = useSearchParams();
  const today = todayIso();
  const thisWeek = mondayOf(today);
  const asked = params.get('semaine') ?? '';
  const week = ISO.test(asked) && mondayOf(asked) < thisWeek ? mondayOf(asked) : thisWeek;
  const sunday = addDays(week, 6);
  const to = sunday < today ? sunday : today;
  const captures = useCaptures(week, sunday);
  const checkins = useCheckins();
  const journal = useJournal();
  const tracking = useTracking();
  const name = firstName(viewer.athleteName);
  const goTo = (w: IsoDate): void => { setParams({ semaine: w }, { replace: true }); };

  const loaded = captures.data && !captures.isPlaceholderData ? captures.data : null;
  const days = loaded ? captureDays(loaded, week, to) : [];
  const filled = days.filter((d) => d.captures.length > 0).length;
  const answer = checkins.data?.find((c) => c.week === week)?.nutrition;
  const summary = [
    answer === undefined || answer === null ? 'Pas encore de bilan' : `Carnet rempli : ${answer ? 'oui' : 'non'} (bilan)`,
    loaded && `${plural(filled, 'jour', 'jours')} sur ${String(days.length)}`,
  ].filter(Boolean).join(' · ');

  return (
    <div className={styles.screen}>
      <div>
        <PageHeader title="Nutrition" onBack={onBack} />
        <p className={styles.muted}>
          {journal.isSuccess && !tracking.nutrition
            ? `Nutrition non suivie par ${name} en ce moment.`
            : `Captures envoyées par ${name}, jour par jour.`}
        </p>
      </div>
      <div className={styles.week}>
        <IconButton icon="back" label="Semaine précédente" onClick={() => { goTo(addDays(week, -7)); }} />
        <span className={styles.weekText}>
          <strong>Semaine du {weekLabel(week)}</strong>
          <span className={styles.muted}>{summary}</span>
        </span>
        <IconButton icon="chevron" label="Semaine suivante" disabled={week === thisWeek} onClick={() => { goTo(addDays(week, 7)); }} />
      </div>
      {captures.isError ? (
        <ErrorNotice message={LOAD_ERROR} onRetry={() => void captures.refetch()} />
      ) : !loaded ? (
        <Skeleton height={220} />
      ) : (
        <>
          {filled > 0 && <p className={styles.muted}>Touche une capture pour l’agrandir.</p>}
          <CaptureDays days={days} today={today} />
        </>
      )}
    </div>
  );
}

/** Athlète : ajoute à aujourd'hui (photo ou galerie, plusieurs à la fois), agrandit, supprime. */
function AthleteNutrition({ onBack }: { onBack: () => void }) {
  const today = todayIso();
  const [shown, setShown] = useState(DAYS_STEP);
  const from = addDays(today, 1 - shown);
  const navigate = useNavigate();
  const journal = useJournal();
  const tracking = useTracking();
  const captures = useCaptures(from, today, tracking.nutrition);
  const links = useCoachLinks();
  const add = useAddCaptures();
  const remove = useRemoveCapture();
  const toast = useToast();
  const confirm = useConfirm();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const coach = links.data?.asAthlete.find((l) => l.status === 'active');

  const send = async (input: HTMLInputElement): Promise<void> => {
    const files = [...(input.files ?? [])];
    // Remis à vide : choisir deux fois la même image doit marcher.
    input.value = '';
    if (files.length === 0) return;
    setBusy(true);
    try {
      const images: Blob[] = [];
      for (const f of files) images.push(await compressImage(f));
      // Jour relu à l'envoi : l'écran a pu rester ouvert après minuit.
      await add.mutateAsync({ day: todayIso(), images });
      toast.show(images.length > 1 ? `${String(images.length)} captures ajoutées.` : 'Capture ajoutée.', 'success');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Capture non enregistrée : réessaie.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const drop = async (capture: NutritionCapture, close: () => void): Promise<void> => {
    const ok = await confirm({
      title: 'Supprimer cette capture ?',
      message: coach ? 'Ton coach ne la verra plus.' : 'Elle sera effacée définitivement.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    remove.mutate(capture.id, {
      onSuccess: () => {
        close();
        toast.show('Capture supprimée.', 'success');
      },
      onError: () => { toast.show('Capture non supprimée : vérifie ta connexion.', 'error'); },
    });
  };

  if (journal.isSuccess && !tracking.nutrition) {
    return (
      <div className={styles.screen}>
        <PageHeader title="Nutrition" onBack={onBack} />
        <EmptyState
          icon="image"
          title="Suivi nutrition désactivé"
          message="Active-le dans Réglages, Suivis, pour ajouter des captures jour par jour."
          action={<Button variant="accent" onClick={() => { void navigate('/settings'); }}>Ouvrir les réglages</Button>}
        />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <div>
        <PageHeader title="Nutrition" onBack={onBack} />
        <p className={styles.muted}>
          Tes captures, jour par jour. {coach ? `${displayName(coach.coachName, coach.coachEmail)} les voit.` : 'Toi seul les vois tant que tu n’as pas de coach.'}
        </p>
      </div>
      <div className={styles.addRow}>
        <Button variant="accent" icon="camera" loading={busy} onClick={() => { camera.current?.click(); }}>Prendre une photo</Button>
        <Button variant="secondary" icon="image" disabled={busy} onClick={() => { gallery.current?.click(); }}>Depuis la galerie</Button>
      </div>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Prendre une photo" onChange={(e) => void send(e.currentTarget)} />
      <input ref={gallery} type="file" accept="image/*" multiple hidden aria-label="Choisir dans la galerie" onChange={(e) => void send(e.currentTarget)} />
      <p className={styles.muted}>
        Plusieurs captures possibles par jour (appli de suivi, repas…). Ajoutées à aujourd’hui ; touche une capture pour
        l’agrandir ou la supprimer.
      </p>
      {captures.isError ? (
        <ErrorNotice message={LOAD_ERROR} onRetry={() => void captures.refetch()} />
      ) : !captures.data ? (
        <Skeleton height={220} />
      ) : (
        <CaptureDays
          days={captureDays(captures.data, from, today)}
          today={today}
          todayExtra={
            <button type="button" className={styles.addTile} disabled={busy} onClick={() => { gallery.current?.click(); }}>
              <Icon name="plus" size={22} />
              Ajouter
            </button>
          }
          renderActions={(capture, close) => (
            <Button variant="danger" icon="trash" fullWidth loading={remove.isPending} onClick={() => void drop(capture, close)}>
              Supprimer
            </Button>
          )}
        />
      )}
      <Button variant="ghost" loading={captures.isPlaceholderData} onClick={() => { setShown((n) => n + DAYS_STEP); }}>
        Voir les jours précédents
      </Button>
    </div>
  );
}
