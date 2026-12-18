import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockBackend } from '../../../src/data/mock';
import { NetworkError } from '../../../src/data/ports';
import { NOW, renderAt } from '../records/helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Réglages > Importer un fichier', () => {
  const csv = (body: string) => new File([body], 'perfs.csv', { type: 'text/csv' });

  async function openMenu() {
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /^Importer un fichier/ }));
    return { user, input: screen.getByLabelText(/Choisir un fichier/) };
  }

  it('imports valid lines and lists per-line errors', async () => {
    const { backend } = renderAt('/settings');
    const { user, input } = await openMenu();
    await user.upload(
      input,
      csv('exercice;reps;poids;date\nDéveloppé couché;2;105;20/11/2026\nFoo;3;50;20/11/2026\n'),
    );
    expect(await screen.findByText('1 ligne importée.')).toBeInTheDocument();
    expect(screen.getByText('1 ligne ignorée :')).toBeInTheDocument();
    expect(screen.getByText('Ligne 3: exercice introuvable (Foo).')).toBeInTheDocument();
    expect((await backend.performances.list()).some((p) => p.weight === 105)).toBe(true);
  });

  it('reports a file without valid lines', async () => {
    renderAt('/settings');
    const { user, input } = await openMenu();
    await user.upload(input, csv('exercice;reps;poids\nFoo;3;50\nDéveloppé couché;x;50\n'));
    expect(await screen.findByText('Aucune ligne importée.')).toBeInTheDocument();
    expect(screen.getByText('2 lignes ignorées :')).toBeInTheDocument();
  });

  it('says when the import is queued offline', async () => {
    const backend = createMockBackend(localStorage);
    vi.spyOn(backend.performances, 'add').mockRejectedValue(new NetworkError('offline'));
    renderAt('/settings', backend);
    const { user, input } = await openMenu();
    await user.upload(input, csv('exercice,reps,poids\nSquat,5,100\nSquat,4,105\n'));
    expect(await screen.findByText(/Hors ligne : 2 lignes en attente/)).toBeInTheDocument();
  });

  it('says when the import failed', async () => {
    const backend = createMockBackend(localStorage);
    vi.spyOn(backend.performances, 'add').mockRejectedValue(new Error('refusé'));
    renderAt('/settings', backend);
    const { user, input } = await openMenu();
    await user.upload(input, csv('exercice,reps,poids\nSquat,5,100\n'));
    expect(await screen.findByText("Import échoué, rien n’a été enregistré : refusé")).toBeInTheDocument();
  });

  it('ignores an empty selection', async () => {
    renderAt('/settings');
    const { input } = await openMenu();
    fireEvent.change(input, { target: { files: [] } });
    await waitFor(() => {
      expect(screen.getByText('Choisir un fichier (.xlsx ou .csv)')).toBeInTheDocument();
    });
    expect(screen.queryByText(/importée/)).toBeNull();
  });

  it('disables the import until the exercises are loaded and reports a load error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const user = userEvent.setup();
    const backend = createMockBackend(localStorage);
    vi.spyOn(backend.exercises, 'list').mockRejectedValue(new NetworkError('offline'));
    renderAt('/settings', backend);
    await user.click(screen.getByRole('button', { name: /^Importer un fichier/ }));
    expect(screen.getByLabelText(/Choisir un fichier/)).toBeDisabled();
    expect(screen.getByText(/import indisponible/)).toHaveAttribute('role', 'alert');
  });

  it('shows a pending state while the exercises load', async () => {
    const user = userEvent.setup();
    const backend = createMockBackend(localStorage);
    vi.spyOn(backend.exercises, 'list').mockReturnValue(new Promise(() => undefined));
    renderAt('/settings', backend);
    await user.click(screen.getByRole('button', { name: /^Importer un fichier/ }));
    expect(screen.getByLabelText(/Choisir un fichier/)).toBeDisabled();
    expect(screen.getByText('Chargement des exercices…')).toBeInTheDocument();
  });
});
