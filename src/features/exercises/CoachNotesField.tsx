import { useEffect, useRef, useState } from 'react';
import { useSaveCoachNotes } from '@/data/queries';
import type { Exercise, Id } from '@/domain/model';
import { Button, Field, useToast } from '@/ui';
import styles from './ExerciseDetailScreen.module.css';

type Status = 'idle' | 'saving' | 'saved' | 'error';

/** CRLF / CR → LF, comme le repo (INV §3.16) : un texte inchangé n'est pas renvoyé. */
const normalize = (s: string): string => s.replace(/\r\n?/g, '\n');

/** File des sauvegardes par exercice (survit au démontage) : elles partent l'une après l'autre. */
const chains = new Map<Id, Promise<unknown>>();

function enqueue<T>(exerciseId: Id, run: () => Promise<T>): Promise<T> {
  const previous = chains.get(exerciseId) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(run);
  chains.set(exerciseId, next);
  const cleanup = () => {
    if (chains.get(exerciseId) === next) chains.delete(exerciseId);
  };
  next.then(cleanup, cleanup);
  return next;
}

interface CoachNotesFieldProps {
  exercise: Exercise;
  /** « Remarques du coach — toutes les variantes », ou sans suffixe avec une seule variante. */
  label: string;
  hint: string;
}

/** Remarque générale du coach (toutes les variantes) : sauvegarde à la sortie du champ, état enregistré / erreur. */
export function CoachNotesField({ exercise, label, hint }: CoachNotesFieldProps) {
  const save = useSaveCoachNotes();
  const toast = useToast();
  const [text, setText] = useState(exercise.coachNotes);
  const [status, setStatus] = useState<Status>('idle');
  const saved = useRef(normalize(exercise.coachNotes));
  const latest = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const persist = async () => {
    const notes = normalize(text);
    if (notes === saved.current) return;
    latest.current += 1;
    const request = latest.current;
    setStatus('saving');
    try {
      await enqueue(exercise.id, () => save.mutateAsync({ exerciseId: exercise.id, notes }));
      saved.current = notes;
      if (mounted.current && request === latest.current) setStatus('saved');
    } catch {
      if (!mounted.current) {
        toast.show(`Remarques du coach de « ${exercise.name} » non enregistrées. Vérifie ta connexion.`, 'error');
      } else if (request === latest.current) {
        setStatus('error');
      }
    }
  };

  return (
    <div className={styles.notesBlock}>
      <Field
        as="textarea"
        label={label}
        hint={hint}
        rows={2}
        value={text}
        placeholder="Consignes d’exécution, tempo, points de vigilance…"
        onChange={(e) => {
          setText(e.target.value);
          if (status !== 'saving') setStatus('idle');
        }}
        onBlur={() => {
          void persist();
        }}
      />
      <p role="status" className={styles.notesStatus}>
        {status === 'saving' && 'Enregistrement…'}
        {status === 'saved' && 'Remarques enregistrées.'}
      </p>
      {status === 'error' && (
        <div role="alert" className={styles.inlineError}>
          <span>Remarques non enregistrées. Vérifie ta connexion : ton texte reste ici.</span>
          <Button
            variant="ghost"
            onClick={() => {
              void persist();
            }}
          >
            Réessayer
          </Button>
        </div>
      )}
    </div>
  );
}
