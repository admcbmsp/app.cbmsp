import { fireEvent, render, screen, within } from '@testing-library/react';
import type { InventoryHistoryEntryDto, InventoryItemDto } from '../../services/api/dto';
import { HistoryDrawer } from './HistoryDrawer';

const item: InventoryItemDto = {
  uuid: 'item-1',
  catalogRecordId: 'catalog-1',
  type: 'Equipamento',
  description: 'Capacete de resgate',
  brand: null,
  model: null,
  origin: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: null,
  nrPatrimonio: 'CBM-001',
  status: 'active',
  sgbId: 'sgb-001',
  sgb: '1 SGB',
  ebId: 'eb-001',
  eb: 'Central',
  placeId: 'place-001',
  place: 'Sala 2',
  quantidade: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
  lastTimeTouched: '2026-01-02T10:00:00Z',
};

const entries: InventoryHistoryEntryDto[] = [{
  id: 'history-1',
  action: 'moved',
  userId: 'user-1',
  userName: 'Mariana Costa',
  timestamp: '2026-01-02T10:00:00Z',
  summary: 'Movido para Sala 2.',
  documentReference: 'OS-123',
}];

test('renders no drawer when there is no selected inventory item', () => {
  const { container } = render(<HistoryDrawer item={null} entries={entries} loading={false} error="" close={jest.fn()} />);

  expect(container).toBeEmptyDOMElement();
});

test('shows the selected item and formatted history events', () => {
  render(<HistoryDrawer item={item} entries={entries} loading={false} error="" close={jest.fn()} />);

  expect(screen.getByRole('dialog', { name: 'Histórico de alterações' })).toHaveAttribute('aria-modal', 'true');
  expect(screen.getByRole('heading', { name: 'Histórico de alterações' })).toBeInTheDocument();
  expect(screen.getByText('Equipamento')).toBeInTheDocument();
  expect(screen.getByText(/Capacete de resgate · Nº de patrimônio CBM-001 · EB Central/)).toBeInTheDocument();
  expect(screen.getByText('Movimentado')).toBeInTheDocument();
  expect(screen.getByText('Movido para Sala 2.')).toBeInTheDocument();
  expect(screen.getByText('Por Mariana Costa')).toBeInTheDocument();
  expect(screen.getByText('Documento: OS-123')).toBeInTheDocument();
  expect(screen.getByText('Alterações registradas para este bem.')).toBeInTheDocument();
  expect(screen.getByRole('article').querySelector('time')).not.toBeEmptyDOMElement();
});

test('shows loading state without displaying the empty-history message', () => {
  render(<HistoryDrawer item={item} entries={[]} loading error="" close={jest.fn()} />);

  expect(screen.getByText(/carregando hist/i)).toBeInTheDocument();
  expect(screen.queryByText(/nenhum evento/i)).not.toBeInTheDocument();
});

test('shows the loading error and hides the empty-history message', () => {
  render(<HistoryDrawer item={item} entries={[]} loading={false} error="Histórico indisponível." close={jest.fn()} />);

  expect(screen.getByRole('alert')).toHaveTextContent('Histórico indisponível.');
  expect(screen.queryByText(/nenhum evento/i)).not.toBeInTheDocument();
});

test('shows the empty state after a successful history request with no events', () => {
  render(<HistoryDrawer item={item} entries={[]} loading={false} error="" close={jest.fn()} />);

  expect(screen.getByText(/ainda não há alterações registradas para este bem/i)).toBeInTheDocument();
});

test('closes from the backdrop and drawer controls', () => {
  const close = jest.fn();
  render(<HistoryDrawer item={item} entries={[]} loading={false} error="" close={close} />);

  fireEvent.click(screen.getByRole('button', { name: 'Fechar detalhes' }));
  expect(close).toHaveBeenCalledTimes(1);

  const closeButtons = screen.getAllByRole('button', { name: 'Fechar histórico' });
  expect(closeButtons).toHaveLength(2);
  fireEvent.click(within(closeButtons[1]).getByText('Fechar histórico'));
  expect(close).toHaveBeenCalledTimes(2);
});
