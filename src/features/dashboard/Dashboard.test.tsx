import { fireEvent, render, screen } from '@testing-library/react';
import type { ApiAppUserDto, InventoryItemDto } from '../../services/api/dto';
import type { AppPage } from '../../types/app';
import { Dashboard } from './Dashboard';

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
  specification: null,
  origin: null,
  acquisitionDate: null,
  manufactureDate: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: 100,
  nrPatrimonio: 'CBM-001',
  status: 'active',
  sgb: '1 SGB',
  eb: 'Central',
  internalLocation: 'Sala 2',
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
  nrPatrimonio: null,
  status: 'pending',
  operationalStatus: 'em-manutencao',
  updatedAt: '2026-01-04T10:00:00Z',
};

const makeCallbacks = () => ({
  navigate: jest.fn<(page: AppPage) => void>(),
  openHistory: jest.fn<(item: InventoryItemDto) => void>(),
  approve: jest.fn<(item: InventoryItemDto) => void>(),
  reject: jest.fn<(item: InventoryItemDto) => void>(),
  create: jest.fn(),
});

test('shows the loading state instead of dashboard metrics', () => {
  render(<Dashboard user={admin} items={[]} loading {...makeCallbacks()} />);

  expect(screen.getByText(/carregando resumo/i)).toBeInTheDocument();
  expect(screen.queryByText('Itens visíveis')).not.toBeInTheDocument();
});

test('renders inventory metrics, category distribution, and recent items', () => {
  render(<Dashboard user={admin} items={[activeItem, pendingItem]} loading={false} {...makeCallbacks()} />);

  expect(screen.getByText(/bom trabalho, mariana/i)).toBeInTheDocument();
  expect(screen.getByText('Itens visíveis').parentElement).toHaveTextContent('2');
  expect(screen.getByText('Pendências').parentElement).toHaveTextContent('1');
  expect(screen.getByText('Valor informado').parentElement).toHaveTextContent('350');
  expect(screen.getByText('Distribuição por catálogo')).toBeInTheDocument();

  const recentSection = screen.getByRole('heading', { name: 'Atualizados recentemente' }).parentElement;
  expect(recentSection).toHaveTextContent('Viatura pendente');
  expect(recentSection).toHaveTextContent('Capacete de resgate');
  expect(screen.getByRole('button', { name: /novo item/i })).toBeInTheDocument();
});

test('exposes administrator actions for pending items and invokes the selected callbacks', () => {
  const callbacks = makeCallbacks();
  render(<Dashboard user={admin} items={[pendingItem]} loading={false} {...callbacks} />);

  fireEvent.click(screen.getByRole('button', { name: 'Aprovar item' }));
  fireEvent.click(screen.getByRole('button', { name: 'Rejeitar item' }));
  fireEvent.click(screen.getAllByRole('button', { name: /viatura pendente/i })[0]);

  expect(callbacks.approve).toHaveBeenCalledWith(pendingItem);
  expect(callbacks.reject).toHaveBeenCalledWith(pendingItem);
  expect(callbacks.openHistory).toHaveBeenCalledWith(pendingItem);
});

test('keeps read-only users from creating or reviewing items while allowing inventory navigation', () => {
  const callbacks = makeCallbacks();
  render(<Dashboard user={reader} items={[pendingItem]} loading={false} {...callbacks} />);

  expect(screen.queryByRole('button', { name: /novo item/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Aprovar item' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Rejeitar item' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /consultar estoque/i }));
  expect(callbacks.navigate).toHaveBeenCalledWith('inventory');
});

test('shows empty states and supports creating an item for inventory managers', () => {
  const manager: ApiAppUserDto = { ...reader, role: 'almoxarife' };
  const callbacks = makeCallbacks();
  render(<Dashboard user={manager} items={[]} loading={false} {...callbacks} />);

  expect(screen.getByText(/nenhuma pendência visível/i)).toBeInTheDocument();
  expect(screen.getByText(/nenhum item disponível/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /novo item/i }));
  expect(callbacks.create).toHaveBeenCalledTimes(1);
});
