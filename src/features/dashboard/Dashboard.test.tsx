import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listPendingInventoryItemRequests, listPendingInventoryWriteOffRequests, listMyInventoryWriteOffRequests } from '../../services/api';
import type { ApiAppUserDto, InventoryItemDto } from '../../services/api/dto';
import { Dashboard } from './Dashboard';

jest.mock('../../services/api', () => ({
  listPendingInventoryItemRequests: jest.fn(),
  listPendingInventoryWriteOffRequests: jest.fn(),
  listMyInventoryWriteOffRequests: jest.fn(),
}));

const mockListPendingItems = listPendingInventoryItemRequests as jest.MockedFunction<typeof listPendingInventoryItemRequests>;
const mockListPendingWriteOffs = listPendingInventoryWriteOffRequests as jest.MockedFunction<typeof listPendingInventoryWriteOffRequests>;
const mockListMyWriteOffs = listMyInventoryWriteOffRequests as jest.MockedFunction<typeof listMyInventoryWriteOffRequests>;

const admin: ApiAppUserDto = {
  id: 'admin-1',
  name: 'Mariana Costa',
  email: 'mariana@example.test',
  role: 'adm',
};

const reader: ApiAppUserDto = { ...admin, role: 'reader' };

const activeItem: InventoryItemDto = {
  uuid: 'item-active',
  catalogRecordId: 'catalog-helmet',
  type: 'Capacete',
  description: 'Capacete de resgate',
  brand: null,
  model: null,
  origin: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: 100,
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
  updatedAt: '2026-01-03T10:00:00Z',
  lastTimeTouched: '2026-01-03T10:00:00Z',
};

const pendingItem: InventoryItemDto = {
  ...activeItem,
  uuid: 'item-pending',
  catalogRecordId: 'catalog-vehicle',
  type: 'Viatura',
  description: 'Viatura pendente',
  valor: 250,
  nrPatrimonio: 'P-123',
  status: 'pending',
  operationalStatus: 'em-manutencao',
  updatedAt: '2026-01-04T10:00:00Z',
};

const makeCallbacks = () => ({
  openHistory: jest.fn<void, [InventoryItemDto]>(),
  approveItem: jest.fn<void, [InventoryItemDto]>(),
  rejectItem: jest.fn<void, [InventoryItemDto]>(),
  create: jest.fn(),
});

beforeEach(() => {
  mockListPendingItems.mockReset().mockResolvedValue([]);
  mockListPendingWriteOffs.mockReset().mockResolvedValue([]);
  mockListMyWriteOffs.mockReset().mockResolvedValue([]);
});

test('shows the loading state instead of dashboard metrics', () => {
  render(<Dashboard user={admin} items={[]} loading {...makeCallbacks()} />);

  expect(screen.getByText(/carregando resumo/i)).toBeInTheDocument();
  expect(screen.queryByText('Itens visíveis')).not.toBeInTheDocument();
});

test('renders inventory metrics, category distribution, and recent items', async () => {
  mockListPendingItems.mockResolvedValue([pendingItem]);
  render(<Dashboard user={admin} items={[activeItem, pendingItem]} loading={false} {...makeCallbacks()} />);

  await waitFor(() => expect(screen.getByText('Pendências aguardando aprovação').parentElement).toHaveTextContent('1'));
  expect(screen.getByRole('heading', { name: 'Resumo do inventário' })).toBeInTheDocument();
  expect(screen.getByText('Bens ativos').parentElement).toHaveTextContent('1');
  expect(screen.getByText('Bens por tipo')).toBeInTheDocument();

  const recentSection = screen.getByRole('heading', { name: 'Bens atualizados recentemente' }).parentElement;
  expect(recentSection).toHaveTextContent('Viatura pendente');
  expect(recentSection).toHaveTextContent('Capacete de resgate');
});

test('exposes administrator actions for pending items and invokes the selected callbacks', async () => {
  mockListPendingItems.mockResolvedValue([pendingItem]);
  const callbacks = makeCallbacks();
  render(<Dashboard user={admin} items={[pendingItem]} loading={false} {...callbacks} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Aprovar bem' }));
  fireEvent.click(screen.getByRole('button', { name: 'Rejeitar bem' }));
  fireEvent.click(screen.getAllByRole('button', { name: /viatura pendente/i })[0]);

  expect(callbacks.approveItem).toHaveBeenCalledWith(pendingItem);
  expect(callbacks.rejectItem).toHaveBeenCalledWith(pendingItem);
  expect(callbacks.openHistory).toHaveBeenCalledWith(pendingItem);
});

test('keeps read-only users from reviewing pending items', () => {
  render(<Dashboard user={reader} items={[pendingItem]} loading={false} {...makeCallbacks()} />);

  expect(screen.queryByRole('button', { name: 'Aprovar bem' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Rejeitar bem' })).not.toBeInTheDocument();
});

test('shows empty request and inventory states for inventory managers', () => {
  const manager: ApiAppUserDto = { ...reader, role: 'almoxarife' };
  render(<Dashboard user={manager} items={[]} loading={false} {...makeCallbacks()} />);

  expect(screen.getByText('Você não tem solicitações para acompanhar.')).toBeInTheDocument();
  expect(screen.getAllByText('Nenhum bem encontrado.')).not.toHaveLength(0);
});
