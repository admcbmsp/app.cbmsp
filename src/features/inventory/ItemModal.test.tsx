import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listAllInventoryLocationEntities, listCatalog } from '../../services/api';
import type { CatalogRecordDto, InventoryLocationEntityDto } from '../../services/api/dto';
import { ItemModal } from './ItemModal';

jest.mock('../../services/api', () => ({
  listAllInventoryLocationEntities: jest.fn(),
  listCatalog: jest.fn(),
}));

const mockListLocationEntities = listAllInventoryLocationEntities as jest.MockedFunction<typeof listAllInventoryLocationEntities>;
const mockListCatalog = listCatalog as jest.MockedFunction<typeof listCatalog>;

const locationEntities: InventoryLocationEntityDto[] = [
  {
    id: 'location-vehicle-01',
    sgb: '1º SGB',
    eb: 'Central',
    type: 'Veículo',
    identifier: 'ABC-1234',
    parentId: null,
    path: '1º SGB / Central / Veículo: ABC-1234',
  },
  {
    id: 'location-room-02',
    sgb: '1º SGB',
    eb: 'Central',
    type: 'Sala',
    identifier: 'Sala de equipamentos',
    parentId: null,
    path: '1º SGB / Central / Sala: Sala de equipamentos',
  },
];

const catalogRecord: CatalogRecordDto = {
  id: 'catalog-extinguisher',
  name: 'Extintor',
  standardizedCode: 'EXT-001',
  category: 'Combate a incêndio',
  subcategory: null,
  description: null,
};

const catalogPage = {
  items: [catalogRecord],
  page: 0,
  size: 25,
  totalItems: 1,
  totalPages: 1,
};

const renderModal = (role: 'adm' | 'almoxarife' = 'adm', onApiError = jest.fn()) => {
  const save = jest.fn().mockResolvedValue(undefined);
  const close = jest.fn();

  render(<ItemModal item={null} role={role} close={close} save={save} onApiError={onApiError} />);

  return { save, close, onApiError };
};

beforeEach(() => {
  mockListLocationEntities.mockReset();
  mockListCatalog.mockReset();
  mockListLocationEntities.mockResolvedValue(locationEntities);
  mockListCatalog.mockResolvedValue(catalogPage);
});

test('loads existing locations and sends the selected entity ID with a new inventory item', async () => {
  const { save } = renderModal();

  expect(screen.getByRole('dialog', { name: 'Cadastrar bem' })).toHaveAttribute('aria-modal', 'true');
  expect(screen.getByRole('dialog')).toHaveAttribute('aria-describedby', 'inventory-dialog-description');
  const typeInput = screen.getByLabelText('Tipo de bem');
  fireEvent.change(typeInput, {
    target: { value: catalogRecord.name },
  });
  await waitFor(() => expect(mockListCatalog).toHaveBeenCalledWith(
    catalogRecord.name, 0, 25, expect.objectContaining({ signal: expect.any(AbortSignal) }),
  ));
  await screen.findByRole('option', { name: locationEntities[1].path });
  const locationSelect = screen.getByRole('combobox', { name: /Localização do bem/i });
  await waitFor(() => expect(locationSelect).toBeEnabled());
  fireEvent.change(locationSelect, {
    target: { value: locationEntities[1].id },
  });
  fireEvent.change(screen.getByLabelText('Descrição do bem'), {
    target: { value: 'Extintor da sala de equipamentos' },
  });
  fireEvent.change(screen.getByLabelText('Situação de uso'), {
    target: { value: 'operacional' },
  });
  fireEvent.change(screen.getByLabelText(/Condição/), { target: { value: 'bom' } });
  expect(typeInput).toHaveValue(catalogRecord.name);
  expect(locationSelect).toHaveValue(locationEntities[1].id);
  const saveButton = screen.getByRole('button', { name: 'Salvar cadastro' });
  await waitFor(() => expect(saveButton).toBeEnabled());
  fireEvent.click(saveButton);

  await waitFor(() => {
    expect(save).toHaveBeenCalledWith(expect.objectContaining({
      type: catalogRecord.name,
      description: 'Extintor da sala de equipamentos',
      locationEntityId: locationEntities[1].id,
      operationalStatus: 'operacional',
      state: 'bom',
    }), null);
  });
  expect(mockListLocationEntities).toHaveBeenCalledWith({}, expect.objectContaining({ signal: expect.any(AbortSignal) }));
});

test('disables submission and reports the API error when existing locations cannot be loaded', async () => {
  const failure = new Error('Serviço de locais indisponível.');
  mockListLocationEntities.mockRejectedValue(failure);
  const onApiError = jest.fn();
  renderModal('adm', onApiError);

  expect(await screen.findByRole('alert')).toHaveTextContent('Serviço de locais indisponível.');
  expect(mockListLocationEntities).toHaveBeenCalledTimes(1);
  expect(onApiError).toHaveBeenCalledWith(failure);
  expect(screen.getByRole('button', { name: 'Salvar cadastro' })).toBeDisabled();
  expect(screen.getByRole('combobox', { name: /Localização do bem/i })).toBeDisabled();
});
