import { useState, type SyntheticEvent } from 'react';
import { useNavigate } from 'react-router';
import { messageOf, useSession } from '@/features/auth';
import { Button, Field, useToast } from '@/ui';
import styles from '../SettingsScreen.module.css';

/** Mot à taper pour confirmer : une suppression ne se fait pas d'un toucher distrait. */
const CONFIRM_WORD = 'SUPPRIMER';

/** Suppression définitive du compte et de toutes ses données, confirmée en tapant un mot. */
export function DeletePanel() {
  const { user, deleteAccount } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const ready = word.trim().toUpperCase() === CONFIRM_WORD;

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(undefined);
    try {
      await deleteAccount();
      toast.show('Compte supprimé. Toutes tes données ont été effacées.', 'success');
      void navigate('/connexion', { replace: true });
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <form className={styles.stack} onSubmit={(e) => void submit(e)} noValidate>
      <p className={styles.danger}>
        Action définitive. Le compte <strong>{user?.email}</strong> et toutes ses données sont effacés : séances, records,
        journal, sommeil, réglages. Rien ne pourra être récupéré.
      </p>
      <p className={styles.text}>Pour garder une copie, exporte d’abord tes données (Réglages, Données).</p>
      <Field
        label={`Tape ${CONFIRM_WORD} pour confirmer`}
        autoComplete="off"
        autoCapitalize="characters"
        value={word}
        error={error}
        onChange={(e) => {
          setWord(e.target.value);
        }}
      />
      <Button type="submit" variant="danger" fullWidth icon="trash" disabled={!ready} loading={busy}>
        Supprimer définitivement
      </Button>
    </form>
  );
}
