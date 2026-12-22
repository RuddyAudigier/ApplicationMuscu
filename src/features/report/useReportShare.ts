import { useEffect, useState } from 'react';
import type { Report } from '@/domain/report';
import { buildPdf, preloadPdf } from '@/platform/pdf';
import { shareFile } from '@/platform/share';
import { renderRecapImage } from '@/platform/shareImage';
import { useToast } from '@/ui';
import { recapFileName, recapImageModel, reportFileName, reportPdfModel, shortDate, summaryLine } from './format';

type Sending = 'image' | 'pdf' | null;

/** Envoi du compte rendu en image ou en PDF. `readOnly` : espace coach (il partage, il n'envoie pas à son coach). */
export function useReportShare(readOnly: boolean): { sending: Sending; share: (kind: 'image' | 'pdf', report: Report) => Promise<void> } {
  const toast = useToast();
  const [sending, setSending] = useState<Sending>(null);

  // Charge jsPDF dès l'affichage : au clic, le partage reste dans la fenêtre d'activation.
  useEffect(() => {
    preloadPdf().catch(() => undefined);
  }, []);

  const share = async (kind: 'image' | 'pdf', current: Report): Promise<void> => {
    setSending(kind);
    try {
      let file: File;
      const name = kind === 'image' ? recapFileName(current) : reportFileName(current);
      try {
        file = kind === 'image'
          ? new File([await renderRecapImage(recapImageModel(current))], name, { type: 'image/png' })
          : new File([await buildPdf(reportPdfModel(current))], name, { type: 'application/pdf' });
      } catch {
        toast.show(
          kind === 'image' ? 'Impossible de générer l’image. Réessaie dans un instant.' : 'Impossible de générer le PDF. Réessaie dans un instant.',
          'error',
        );
        return;
      }
      try {
        const result = await shareFile(file, {
          title: `${kind === 'image' ? 'Récap' : 'Compte rendu'} · ${current.title}`,
          text: `Compte rendu de la séance ${current.title} (${shortDate(current.date)}) : ${summaryLine(current)}.`,
          dialogTitle: readOnly ? 'Partager le compte rendu' : 'Envoyer au coach',
        });
        if (result === 'shared') toast.show(kind === 'image' ? 'Récap partagé.' : 'Compte rendu partagé.', 'success');
        else if (result === 'downloaded') toast.show(`${kind === 'image' ? 'Image' : 'PDF'} téléchargé : ${name}`, 'success');
      } catch {
        toast.show(
          `Le partage ${kind === 'image' ? 'de l’image' : 'du PDF'} a échoué : il n’a pas été envoyé. Réessaie dans un instant.`,
          'error',
        );
      }
    } finally {
      setSending(null);
    }
  };

  return { sending, share };
}
