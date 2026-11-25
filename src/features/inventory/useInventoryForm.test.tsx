import { act, renderHook, waitFor } from '@testing-library/react';
import { listAllInventoryLocationEntities, listCatalog } from '../../services/api';
import type {
  CatalogRecordDto,
  InventoryItemDto,
  InventoryLocationEntityDto,
  PagedResultDto,
} from '../../services/api/dto';
import type { InventoryWritePayloadDto } from '../../services/api/dto';
import { useInventoryForm } from './useInventoryForm';

jest.mock('../../services/api', () => ({
  listAllInventoryLocationEntities: jest.fn(),
  listCatalog: jest.fn(),
}));

const mockListLocations = listAllInventoryLocationEntities as jest.MockedFunction<typeof listAllInventoryLocationEntities>;
const mockListCatalog = listCatalog as jest.MockedFunction<typeof listCatalog>;

const location: InventoryLocationEntityDto = {
  id: 'location-1',
  sgb: '1º SGB',
  eb: 'Central',
  type: 'Sala',
  identifier: 'Sala 1',
  parentId: null,
  path: '1º SGB / Central / Sala 1',
};

const catalogRecord: CatalogRecordDto = {
  id: 'catalog-1',
  name: 'Extintor',
  standardizedCode: 'EXT-001',
  category: 'Segurança',
  subcategory: null,
  description: null,
};

const catalogPage = (items: CatalogRecordDto[], page = 0, totalPages = 1): PagedResultDto<CatalogRecordDto> => ({
  items,
  page,
  size: 100,
  totalItems: items.length,
  totalPages,
});

const existingItem: InventoryItemDto = {
  uuid: 'item-1',
  catalogRecordId: catalogRecord.id,
  type: catalogRecord.name,
  description: 'Extintor principal',
  brand: 'Marca',
  model: 'Modelo',
  specification: null,
  origin: null,
  acquisitionDate: null,
  manufactureDate: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: 100,
  nrPatrimonio: 'CBM-001',
  status: 'active',
  sgb: '1º SGB',
  eb: 'Central',
  internalLocation: 'Sala 1',
  locationEntityId: location.id,
  locationEntity: location,
  quantidade: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
  lastTimeTouched: '2026-01-01T10:00:00Z',
};

const formEvent = () => ({ preventDefault: jest.fn() } as unknown as React.FormEvent<HTMLFormElement>);

const createOptions = (overrides: Partial<Parameters<typeof useInventoryForm>[0]> = {}) => ({
  item: null,
  role: 'adm' as const,
  close: jest.fn(),
  save: jest.fn().mockResolvedValue(undefined),
  onApiError: jest.fn(),
  ...overrides,
});

const waitForCatalogAndLocations = async () => {
  await waitFor(() => expect(mockListLocations).toHaveBeenCalled());
  await waitFor(() => expect(mockListCatalog).toHaveBeenCalled());
};

beforeEach(() => {
  mockListLocations.mockReset();
  mockListLocations.mockResolvedValue([location]);
  mockListCatalog.mockReset();
  mockListCatalog.mockResolvedValue(catalogPage([catalogRecord]));
});

test('loads the approved catalog and existing location options', async () => {
  const { result } = renderHook(() => useInventoryForm(createOptions()));

  await waitForCatalogAndLocations();
  await waitFor(() => expect(result.current.catalogChoices).toEqual([catalogRecord]));
  await waitFor(() => expect(result.current.locationEntities).toEqual([location]));

  expect(mockListLocations).toHaveBeenCalledWith({}, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(mockListCatalog).toHaveBeenCalledWith('', 0, 100, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(result.current.locationLoading).toBe(false);
});

test('normalizes administrator fields and submits the selected catalog and location IDs', async () => {
  const options = createOptions();
  const { result } = renderHook(() => useInventoryForm(options));
  await waitForCatalogAndLocations();

  act(() => {
    result.current.selectCatalog(catalogRecord.id);
    result.current.setField('locationEntityId', location.id);
    result.current.setField('description', '  Extintor da sala  ');
    result.current.setField('brand', '  CBM  ');
    result.current.setField('valor', '125.50');
    result.current.setField('operationalStatus', 'operacional');
    result.current.setField('state', 'bom');
  });

  await act(async () => result.current.submit(formEvent()));

  expect(options.save).toHaveBeenCalledWith(expect.objectContaining({
    catalogRecordId: catalogRecord.id,
    description: 'Extintor da sala',
    brand: 'CBM',
    valor: 125.5,
    operationalStatus: 'operacional',
    state: 'bom',
    locationEntityId: location.id,
  }), null);
  expect(result.current.busy).toBe(false);
});

test('validates catalog, location, and nonnegative value before saving', async () => {
  const options = createOptions();
  const { result } = renderHook(() => useInventoryForm(options));
  await waitForCatalogAndLocations();

  await act(async () => result.current.submit(formEvent()));
  expect(result.current.error).toMatch(/registro aprovado do catálogo/i);

  act(() => result.current.selectCatalog(catalogRecord.id));
  await act(async () => result.current.submit(formEvent()));
  expect(result.current.error).toMatch(/local já cadastrado/i);

  act(() => {
    result.current.setField('locationEntityId', location.id);
    result.current.setField('valor', '-1');
  });
  await act(async () => result.current.submit(formEvent()));
  expect(result.current.error).toMatch(/igual ou maior que zero/i);
  expect(options.save).not.toHaveBeenCalled();
});

test('sends only allowed changes for an inventory manager and clears condition for nonoperational items', async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  const options = createOptions({ item: existingItem, role: 'almoxarife', save });
  const { result } = renderHook(() => useInventoryForm(options));
  await waitForCatalogAndLocations();

  act(() => result.current.setField('operationalStatus', 'em-manutencao'));
  await act(async () => result.current.submit(formEvent()));

  const payload = save.mock.calls[0][0] as InventoryWritePayloadDto;
  expect(payload).toEqual({ operationalStatus: 'em-manutencao', state: null });
  expect(options.save).toHaveBeenCalledWith(payload, existingItem);
});

test('closes an unchanged edit without sending an empty update', async () => {
  const options = createOptions({ item: existingItem });
  const { result } = renderHook(() => useInventoryForm(options));
  await waitForCatalogAndLocations();

  await act(async () => result.current.submit(formEvent()));

  expect(options.close).toHaveBeenCalledTimes(1);
  expect(options.save).not.toHaveBeenCalled();
});

test('keeps the modal open and exposes a save error when the API rejects the update', async () => {
  const failure = new Error('Falha ao salvar o item.');
  const options = createOptions({ save: jest.fn().mockRejectedValue(failure) });
  const { result } = renderHook(() => useInventoryForm(options));
  await waitForCatalogAndLocations();
  act(() => {
    result.current.selectCatalog(catalogRecord.id);
    result.current.setField('locationEntityId', location.id);
  });

  await act(async () => result.current.submit(formEvent()));

  expect(result.current.error).toBe(failure.message);
  expect(result.current.busy).toBe(false);
  expect(options.close).not.toHaveBeenCalled();
});

test('appends catalog pages and restarts the search from page zero', async () => {
  const secondRecord: CatalogRecordDto = { ...catalogRecord, id: 'catalog-2', name: 'Viatura' };
  mockListCatalog
    .mockResolvedValueOnce(catalogPage([catalogRecord], 0, 2))
    .mockResolvedValueOnce(catalogPage([secondRecord], 1, 2))
    .mockResolvedValueOnce(catalogPage([secondRecord]));
  const { result } = renderHook(() => useInventoryForm(createOptions()));
  await waitForCatalogAndLocations();
  await waitFor(() => expect(result.current.catalogChoices).toEqual([catalogRecord]));

  act(() => result.current.loadMoreCatalog());
  await waitFor(() => expect(result.current.catalogChoices).toEqual([catalogRecord, secondRecord]));
  expect(mockListCatalog).toHaveBeenNthCalledWith(2, '', 1, 100, expect.objectContaining({ signal: expect.any(AbortSignal) }));

  act(() => result.current.searchCatalog('viatura'));
  await waitFor(() => expect(mockListCatalog).toHaveBeenNthCalledWith(3, 'viatura', 0, 100, expect.objectContaining({ signal: expect.any(AbortSignal) })));
  await waitFor(() => expect(result.current.catalogChoices).toEqual([secondRecord]));
});

test('aborts obsolete catalog queries when the search changes', async () => {
  mockListCatalog.mockImplementation(() => new Promise(() => undefined));
  const { result, unmount } = renderHook(() => useInventoryForm(createOptions()));
  await waitFor(() => expect(mockListCatalog).toHaveBeenCalledTimes(1));
  const oldSignal = mockListCatalog.mock.calls[0][3]?.signal;

  act(() => result.current.searchCatalog('capacete'));
  await waitFor(() => expect(mockListCatalog).toHaveBeenCalledTimes(2));

  expect(oldSignal?.aborted).toBe(true);
  const currentSignal = mockListCatalog.mock.calls[1][3]?.signal;
  unmount();
  expect(currentSignal?.aborted).toBe(true);
});
