import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockBackend } from '../../../src/data/mock';
import { addDays } from '../../../src/domain/dates';
import { benchPerf, exerciseIds, NOW, renderAt } from './helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Seize séances d'un jour chacune, la plus récente à 42 reps. */
async function seeded() {
  const backend = createMockBackend(localStorage);
  const { bench } = await exerciseIds(backend);
  await backend.performances.add(Array.from({ length: 16 }, (_, i) =>
    benchPerf(bench, { sessionName: 'Haut', reps: i === 0 ? 42 : 5, weight: 60, performanceDate: addDays('2026-11-22', -i) })));
  return { backend, bench };
}

it('journal : récentes d’abord, suite à la demande, un toucher ouvre le compte rendu', async () => {
  const user = userEvent.setup();
  const { backend } = await seeded();
  const { router } = renderAt('/journal', backend);
  const cards = () => screen.getAllByRole('link', { name: /Haut/ });
  expect((await screen.findAllByRole('link', { name: /Haut/ }))[0]).toHaveTextContent(/22 novembre.*42 × 60/);
  expect(cards()).toHaveLength(10);
  await user.click(screen.getByRole('button', { name: 'Voir les séances précédentes' }));
  expect(cards()).toHaveLength(16);
  const [first] = cards();
  if (!first) throw new Error('carte');
  await user.click(first);
  await waitFor(() => { expect(router.state.location.search).toContain('date=2026-11-22'); });
});

it('Records : ligne à 42 reps et historique de l’exercice', async () => {
  const user = userEvent.setup();
  const { backend, bench } = await seeded();
  renderAt(`/records/${bench}`, backend);
  expect(await screen.findByRole('rowheader', { name: '42' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Historique' }));
  const list = screen.getByRole('list', { name: 'Historique de l’exercice' });
  expect(within(list).getAllByRole('link')[0]).toHaveTextContent('S142 × 60 kg');
  await user.click(screen.getByRole('button', { name: 'Voir les séances précédentes' }));
  expect(within(list).getAllByRole('link').length).toBeGreaterThan(15);
});
