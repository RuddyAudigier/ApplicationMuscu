import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleReport } from './fixtures';

const mocks = vi.hoisted(() => ({
  buildPdf: vi.fn(),
  preloadPdf: vi.fn(),
  shareFile: vi.fn(),
  renderRecapImage: vi.fn(),
}));

vi.mock('@/platform/pdf', () => ({ buildPdf: mocks.buildPdf, preloadPdf: mocks.preloadPdf }));
vi.mock('@/platform/share', () => ({ shareFile: mocks.shareFile }));
vi.mock('@/platform/shareImage', () => ({ renderRecapImage: mocks.renderRecapImage }));

import { createMockBackend } from '@/data/mock';
import { BackendProvider } from '@/data/queries';
import { ReportScreen } from '@/features/report';
import { loadLastReport, saveLastReport } from '@/features/workout';
import { UiProvider } from '@/ui';

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <BackendProvider backend={createMockBackend(localStorage)}>
        <UiProvider>
          <MemoryRouter initialEntries={['/report']}>
            <Routes>
              <Route path="/report" element={<ReportScreen />} />
              <Route path="/" element={<p>Accueil</p>} />
            </Routes>
          </MemoryRouter>
        </UiProvider>
      </BackendProvider>
    </QueryClientProvider>,
  );
}

describe('ReportScreen', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
    mocks.buildPdf.mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }));
    mocks.preloadPdf.mockResolvedValue({});
    mocks.renderRecapImage.mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
  });

  it('shows an empty state with a link home when there is no report', async () => {
    renderScreen();
    expect(screen.getByRole('heading', { level: 1, name: 'Compte rendu' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Aucune séance terminée' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: "Retour à l'accueil" }));
    expect(screen.getByText('Accueil')).toBeInTheDocument();
  });

  it('renders header, stat tiles and per-exercise series', () => {
    saveLastReport(sampleReport);
    renderScreen();
    expect(screen.getByRole('heading', { level: 1, name: 'Séance terminée' })).toBeInTheDocument();
    const meta = screen.getByText(/Haut du corps · lundi 23\/11 · 52 min/);
    expect(meta).toHaveTextContent(/^Cycle A Haut du corps/);
    expect(screen.getByText('Cycle', { exact: false, selector: '.visually-hidden' })).toBeInTheDocument();
    expect(screen.getAllByText('PR')[0]?.parentElement).toHaveTextContent('2PR');
    expect(screen.getByText('séries').parentElement).toHaveTextContent('3séries');
    expect(screen.getByText('exercices').parentElement).toHaveTextContent('2exercices');

    const bench = screen.getByRole('list', { name: 'Séries — Développé couché' });
    const rows = within(bench).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('S1');
    expect(rows[0]).toHaveTextContent('4 × 100 kg');
    expect(rows[0]).toHaveTextContent('Classique');
    expect(rows[0]).toHaveTextContent('RPE 9');
    // Le type de PR atteint les lecteurs d'écran via du texte masqué visuellement.
    expect(within(rows[0] as HTMLElement).getByText('Record personnel : record de répétitions')).toHaveClass('visually-hidden');
    expect(within(rows[0] as HTMLElement).getByText('PR')).toHaveAttribute('aria-hidden', 'true');
    expect(rows[1]).toHaveTextContent('5 × 82,5 kg');
    expect(within(rows[1] as HTMLElement).queryByText('PR')).toBeNull();
    expect(screen.getByText('1 série')).toBeInTheDocument();
    expect(screen.queryByText(/fatigué/i)).toBeNull();
    expect(screen.queryByText('Forme du jour')).toBeNull();
    expect(screen.getByText('Record personnel : record hybride')).toBeInTheDocument();
    expect(mocks.preloadPdf).toHaveBeenCalledTimes(1);
  });

  it('handles a report without cycle, series or PR kind', () => {
    saveLastReport({
      ...sampleReport,
      cycle: null,
      seriesCount: 1,
      exerciseCount: 1,
      exercises: [],
    });
    renderScreen();
    expect(screen.getByText(/Haut du corps · lundi/)).toHaveTextContent(/^Hors cycle · Haut du corps/);
    expect(screen.getByText('série')).toBeInTheDocument();
    expect(screen.getByText('exercice')).toBeInTheDocument();
    expect(screen.getByText('Aucune série validée pendant cette séance.')).toBeInTheDocument();
  });

  it('shows a bare PR badge when the kind is unknown', () => {
    saveLastReport({
      ...sampleReport,
      exercises: [{ exerciseId: 'x', energy: null, warmupSets: [], variant: 'Classique', setup: '', note: '', name: 'X', seriesLabel: '1 série', series: [{ n: 1, variant: 'Classique', reps: 1, weight: 1, rpe: 8, isPr: true, prKind: null, status: 'pr' }] }],
    });
    renderScreen();
    expect(screen.getByRole('list', { name: 'Séries — X' })).toContainElement(screen.getByText('Record personnel'));
  });

  it('survives a failed jspdf preload', () => {
    mocks.preloadPdf.mockRejectedValue(new Error('offline'));
    saveLastReport(sampleReport);
    renderScreen();
    expect(screen.getByRole('button', { name: 'Envoyer le PDF' })).toBeEnabled();
  });

  it('shows an error, not a false success, when sharing fails', async () => {
    saveLastReport(sampleReport);
    mocks.shareFile.mockRejectedValue(new Error('native share failed'));
    renderScreen();
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le PDF' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Le partage du PDF a échoué : il n’a pas été envoyé.");
    expect(screen.queryByText(/PDF téléchargé/)).toBeNull();
    expect(screen.queryByText('Compte rendu partagé.')).toBeNull();
  });

  it('builds the PDF and shares it with a sanitized file name', async () => {
    saveLastReport(sampleReport);
    mocks.shareFile.mockResolvedValue('shared');
    renderScreen();
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le PDF' }));
    await screen.findByText('Compte rendu partagé.');
    const model = mocks.buildPdf.mock.calls[0]?.[0] as { title: string; summary: string };
    expect(model.title).toBe('Compte rendu · Haut du corps');
    expect(model.summary).toBe('2 PR · 3 séries · 2 exercices');
    const [file, meta] = mocks.shareFile.mock.calls[0] as [File, { dialogTitle: string }];
    expect(file.name).toBe('compte-rendu-haut-du-corps-2026-11-23.pdf');
    expect(file.type).toBe('application/pdf');
    expect(meta.dialogTitle).toBe('Envoyer au coach');
  });

  it('tells the user when the PDF was downloaded, stays quiet on cancel', async () => {
    saveLastReport(sampleReport);
    mocks.shareFile.mockResolvedValueOnce('downloaded').mockResolvedValueOnce('cancelled');
    renderScreen();
    const button = screen.getByRole('button', { name: 'Envoyer le PDF' });
    await userEvent.click(button);
    await screen.findByText('PDF téléchargé : compte-rendu-haut-du-corps-2026-11-23.pdf');
    await waitFor(() => {
      expect(button).toBeEnabled();
    });
    await userEvent.click(button);
    await waitFor(() => {
      expect(mocks.shareFile).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByText('Compte rendu partagé.')).toBeNull();
  });

  it('reports PDF generation errors', async () => {
    saveLastReport(sampleReport);
    mocks.buildPdf.mockRejectedValue(new Error('boom'));
    renderScreen();
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le PDF' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de générer le PDF.');
    expect(mocks.shareFile).not.toHaveBeenCalled();
  });

  it('shares the recap image with every exercise and the notes being typed', async () => {
    saveLastReport(sampleReport);
    mocks.shareFile.mockResolvedValue('shared');
    renderScreen();
    await userEvent.type(screen.getByRole('textbox', { name: 'Ressenti — Curl' }), 'Coude sensible');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le récap au coach (image)' }));
    await screen.findByText('Récap partagé.');
    const model = mocks.renderRecapImage.mock.calls[0]?.[0] as { exercises: { name: string; note: string }[] };
    expect(model.exercises.map((e) => [e.name, e.note])).toEqual([['Développé couché', ''], ['Curl', 'Coude sensible']]);
    const [file] = mocks.shareFile.mock.calls[0] as [File];
    expect(file.name).toBe('recap-haut-du-corps-2026-11-23.png');
    expect(file.type).toBe('image/png');
  });

  it('reports image generation errors', async () => {
    saveLastReport(sampleReport);
    mocks.renderRecapImage.mockRejectedValue(new Error('canvas'));
    renderScreen();
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le récap au coach (image)' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de générer l’image.');
    expect(mocks.shareFile).not.toHaveBeenCalled();
  });

  it('edits the energy (tap again clears) and the session note, kept in the local report', async () => {
    saveLastReport(sampleReport);
    renderScreen();
    const pile = screen.getByRole('group', { name: 'Énergie — Curl' });
    await userEvent.click(within(pile).getByRole('button', { name: 'Énergie 3 sur 10' }));
    expect(loadLastReport()?.exercises[1]?.energy).toBe(3);
    expect(within(pile).getByRole('button', { name: 'Énergie 3 sur 10' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(pile).getByRole('button', { name: 'Énergie 3 sur 10' }));
    expect(loadLastReport()?.exercises[1]?.energy).toBeNull();

    const note = screen.getByRole('textbox', { name: 'Ressenti — Développé couché' });
    await userEvent.type(note, 'Épaule ok ');
    await userEvent.tab();
    expect(loadLastReport()?.exercises[0]?.note).toBe('Épaule ok');
  });

  it('links back home', async () => {
    saveLastReport(sampleReport);
    renderScreen();
    await userEvent.click(screen.getByRole('link', { name: "Retour à l'accueil" }));
    expect(screen.getByText('Accueil')).toBeInTheDocument();
  });
});
