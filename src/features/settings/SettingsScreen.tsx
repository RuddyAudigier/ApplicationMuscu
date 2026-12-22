import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useBackend } from '@/data/queries';
import { PageHeader, Sheet } from '@/ui';
import { AccountCard } from './AccountCard';
import { CoachSections } from './CoachSection';
import { isPanel, panelItem, SETTINGS_GROUPS, SETTINGS_ITEMS, type PanelId, type SettingsContext } from './settingsItems';
import { SettingsGroup, SettingsRow } from './SettingsRow';
import { useCycleSummary, useSyncSummary } from './summaries';
import { useDisplayPreferences, useReminderPreferences } from './usePreferences';
import styles from './SettingsScreen.module.css';

/**
 * Réglages : compte en tête, coach et suivis réglés sur place, puis les réglages faits une fois ou rarement, groupés en lignes
 * (valeur actuelle visible) qui ouvrent chacune leur panneau. Lignes et panneaux viennent de `SETTINGS_ITEMS` ;
 * l’écran ne fait que tenir l’état et les assembler.
 */
export function SettingsScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { kind } = useBackend();
  const requested: unknown = (location.state as { panel?: unknown } | null)?.panel;
  const [panel, setPanel] = useState<PanelId | null>(isPanel(requested) ? requested : null);
  const [display, setDisplay] = useDisplayPreferences();
  const [reminders, setReminders] = useReminderPreferences();
  const close = () => {
    setPanel(null);
  };
  const ctx: SettingsContext = {
    kind,
    cycle: useCycleSummary(),
    sync: useSyncSummary(),
    display,
    setDisplay,
    reminders,
    setReminders,
    close,
  };

  /* Ouvert directement (lien, rechargement) : pas d’historique interne, retour à l’accueil. */
  const goBack = () => {
    if (location.key === 'default') void navigate('/');
    else void navigate(-1);
  };
  const open = panel ? panelItem(panel) : null;

  return (
    <div className={styles.screen}>
      <PageHeader title="Réglages" onBack={goBack} />
      <AccountCard />
      <CoachSections />

      {SETTINGS_GROUPS.map((group) => (
        <SettingsGroup key={group} title={group}>
          {SETTINGS_ITEMS.filter((item) => item.group === group && (!('available' in item) || item.available())).map((item) => (
            <SettingsRow
              key={item.id}
              icon={item.icon}
              title={item.title}
              {...item.summary(ctx)}
              onClick={() => {
                if ('render' in item) setPanel(item.id);
                else void navigate(item.to);
              }}
            />
          ))}
        </SettingsGroup>
      ))}

      <footer className={styles.about}>
        <p className={styles.aboutName}>MyMuscle</p>
        <p className={styles.text}>
          Méthode fontesque : deux cycles A/B alternés par blocs de quelques semaines, une tentative de PR choisie avant
          chaque série, et des séries modulables selon la forme du jour.
        </p>
      </footer>

      <Sheet open={open !== null} onClose={close} title={open?.title ?? ''}>
        {open?.render(ctx)}
      </Sheet>
    </div>
  );
}
