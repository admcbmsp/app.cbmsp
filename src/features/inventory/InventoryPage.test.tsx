import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listAllInventory, listAllInventoryTypes } from '../../services/api';
import type { ApiAppUserDto as AppUser, InventoryItemDto } from '../../services/api/dto';
import { InventoryPage } from './InventoryPage';

jest.mock('../../services/api', () => ({
  listAllInventory: jest.fn(),
  listAllInventoryTypes: jest.fn().mockResolvedValue([]),
}));
const mockListAllInventory = listAllInventory as jest.MockedFunction<typeof listAllInventory>;
const mockListAllInventoryTypes = listAllInventoryTypes as jest.MockedFunction<typeof listAllInventoryTypes>;

const user: AppUser = {
  id: 'reader-1',
  name: 'Mariana Costa',
  email: 'mariana@example.test',
  role: 'reader',
};

const inventoryItem: InventoryItemDto = {
  uuid: 'item-1',
  inventoryTypeId: 'type-1',
  inventoryTypeName: 'Extintor',
  type: 'Extintor',
  catalogCategory: 'INTENDÊNCIA',
  description: null,
  origin: null,
  state: 'novo',
  operationalStatus: 'operacional',
  valor: null,
  nrPatrimonio: '123',
  status: 'active',
  sgbId: 'sgb-1',
  sgb: '1º SGB',
  ebId: 'eb-1',
  eb: 'EB 1',
  placeId: 'place-1',
  place: 'Depósito',
  quantidade: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-02T10:00:00Z',
  lastTimeTouched: '2026-01-02T10:00:00Z',
};

beforeEach(() => {
  mockListAllInventory.mockReset();
  mockListAllInventory.mockResolvedValue([]);
  mockListAllInventoryTypes.mockReset();
  mockListAllInventoryTypes.mockResolvedValue([]);
});

test('searches only catalog registrations and leaves physical fields for the detail view', async () => {
  render(
    <InventoryPage
      user={user}
      preferences={{}}
      savePreferences={jest.fn().mockResolvedValue({})}
      refreshKey={0}
      onError={jest.fn()}
      openHistory={jest.fn()}
      edit={jest.fn()}
      approve={jest.fn()}
      reject={jest.fn()}
      selectedCatalogRecordId={null}
      selectedCatalogDescription={null}
      openCatalogItem={jest.fn()}
      backToInventory={jest.fn()}
    />,
  );

  await waitFor(() => expect(mockListAllInventory).toHaveBeenCalledWith({}, expect.anything()));
  expect(screen.queryByLabelText('SGB')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('EB')).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Localiza/i)).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Buscar tipo de bem'), { target: { value: 'Gerador' } });
  expect(screen.getByLabelText('Buscar tipo de bem')).toHaveValue('Gerador');
  expect(mockListAllInventory).toHaveBeenCalledTimes(1);
});

test('shows active filters as removable chips and clears all filters together', async () => {
  mockListAllInventory.mockResolvedValue([inventoryItem]);
  render(
    <InventoryPage
      user={user}
      preferences={{}}
      savePreferences={jest.fn().mockResolvedValue({})}
      refreshKey={0}
      onError={jest.fn()}
      openHistory={jest.fn()}
      edit={jest.fn()}
      approve={jest.fn()}
      reject={jest.fn()}
      selectedCatalogRecordId={null}
      selectedCatalogDescription={null}
      openCatalogItem={jest.fn()}
      backToInventory={jest.fn()}
    />,
  );

  await waitFor(() => expect(mockListAllInventory).toHaveBeenCalledWith({}, expect.anything()));
  fireEvent.change(screen.getByLabelText('Buscar tipo de bem'), { target: { value: 'Extintor' } });
  expect(screen.getByRole('button', { name: 'Remover filtro Busca: Extintor' })).toBeInTheDocument();

  const selectFilterValue = (filterName: RegExp, optionLabel: string) => {
    fireEvent.click(screen.getByRole('button', { name: filterName }));
    fireEvent.click(screen.getByRole('checkbox', { name: optionLabel }));
    fireEvent.click(screen.getByRole('button', { name: filterName }));
  };
  selectFilterValue(/^Categoria$/, 'INTENDÊNCIA');
  selectFilterValue(/^Situação do cadastro$/, 'Ativo');
  selectFilterValue(/^Condição$/, 'Novo');
  selectFilterValue(/^Situação de uso$/, 'Operacional');

  const categoryFilterButton = screen.getByRole('button', { name: /^Categoria$/ });
  expect(categoryFilterButton).toHaveTextContent('Categoria');
  expect(categoryFilterButton).not.toHaveTextContent('INTENDÊNCIA');
  expect(categoryFilterButton).toHaveClass('border-primary', 'text-primary');

  const activeFilters = screen.getByRole('list', { name: 'Filtros ativos' });
  expect(activeFilters.parentElement?.firstElementChild).toHaveTextContent('Limpar');
  expect(activeFilters).toHaveTextContent('Busca: Extintor');
  expect(activeFilters).toHaveTextContent('Categoria: INTENDÊNCIA');
  expect(activeFilters).toHaveTextContent('Situação do cadastro: Ativo');
  expect(activeFilters).toHaveTextContent('Condição: Novo');
  expect(activeFilters).toHaveTextContent('Situação de uso: Operacional');

  fireEvent.click(screen.getByRole('button', { name: 'Remover filtro Categoria: INTENDÊNCIA' }));
  expect(screen.queryByRole('button', { name: 'Remover filtro Categoria: INTENDÊNCIA' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Remover filtro Situação do cadastro: Ativo' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
  expect(screen.queryByRole('list', { name: 'Filtros ativos' })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Buscar tipo de bem')).toHaveValue('');
});
