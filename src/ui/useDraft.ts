import { useState } from 'react';

/**
 * Texte en cours de saisie d'une valeur enregistrée ailleurs. Si la valeur enregistrée change (autre
 * appareil, fin d'un envoi), le champ la reprend, sauf s'il contient du texte pas encore enregistré.
 */
export function useDraft(saved: string): [string, (text: string) => void] {
  const [base, setBase] = useState(saved);
  const [text, setText] = useState(saved);
  if (saved !== base) {
    setBase(saved);
    if (text.trim() === base.trim()) setText(saved);
  }
  return [text, setText];
}
