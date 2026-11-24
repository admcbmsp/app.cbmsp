import { act, renderHook, waitFor } from '@testing-library/react';
import { listAllInventory } from '../../services/api';
import type { InventoryItemDto } from '../../services/api/dto';
import { defaultColumns } from '../inventory/inventory.constants';
import type { ColumnKey } from '../inventory/inventory.types';
import { downloadInventory } from './exportInventory';
import { useInventoryExport } from './useInventoryExport';

jest.mock('../../services/api', () => ({
  listAllInventory: jest.fn(),
}));

jest.mock('./exportInventory', () => ({
  downloadInventory: jest.fn(),
}));

const mockListAllInventory = listAllInventory as jest.MockedFunction<typeof listAllInventory>;
const mockDownloadInventory = downloadInventory as jest.MockedFunction<typeof downloadInventory>;

const item: InventoryItemDto = {
  uuid: 'item-1',
  catalogRecordId: 'catalog-1',
  type: 'Equipamento',
  description: 'Capacete',
  brand: null,
  model: null,
  specification: null,
  origin: null,
  acquisitionDate: null,
  manufactureDate: null,
  state: 'bom',
  operationalStatus: 'operacional',
  valor: null,
  nrPatrimonio: 'CBM-001',
  status: 'active',
  sgb: '1 SGB',
  eb: 'Central',
  internalLocation: 'Sala 2',
  quantidade: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
  lastTimeTouched: '2026-01-01T10:00:00Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockListAllInventory.mockResolvedValue([item]);
  mockDownloadInventory.mockReturnValue('Arquivo exportado.');
});

test('loads all inventory and tracks the preparation state', async () => {
  let resolveItems: ((items: InventoryItemDto[]) => void) | undefined;
  mockListAllInventory.mockImplementation(() => new Promise((resolve) => {
    resolveItems = resolve;
  }));
  const { result } = renderHook(() => useInventoryExport({ onError: jest.fn(), onExported: jest.fn() }));

  act(() => { void result.current.prepare(); });
  expect(result.current.loading).toBe(true);
  expect(mockListAllInventory).toHaveBeenCalledTimes(1);

  await act(async () => resolveItems?.([item]));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.items).toEqual([item]);
});

test('reports preparation failures and always clears the loading state', async () => {
  const failure = new Error('Falha ao preparar exportação.');
  const onError = jest.fn();
  mockListAllInventory.mockRejectedValue(failure);
  const { result } = renderHook(() => useInventoryExport({ onError, onExported: jest.fn() }));

  await act(async () => result.current.prepare());

  expect(onError).toHaveBeenCalledWith(failure);
  expect(result.current.items).toBeNull();
  expect(result.current.loading).toBe(false);
});

test.each(['csv', 'pdf'] as const)('exports all loaded inventory as %s', async (format) => {
  const onExported = jest.fn();
  const { result } = renderHook(() => useInventoryExport({ onError: jest.fn(), onExported }));
  await act(async () => result.current.prepare());

  act(() => result.current.exportAll(format));

  expect(mockDownloadInventory).toHaveBeenCalledWith([item], defaultColumns, format, 'almoxarifado-cbm-sp');
  expect(onExported).toHaveBeenCalledWith('Arquivo exportado.');
  expect(result.current.items).toBeNull();
});

test('exports the current page as a PDF with the selected columns', () => {
  const onExported = jest.fn();
  const keys: ColumnKey[] = ['item', 'eb'];
  const { result } = renderHook(() => useInventoryExport({ onError: jest.fn(), onExported }));

  act(() => result.current.exportPage([item], keys));

  expect(mockDownloadInventory).toHaveBeenCalledWith([item], keys, 'pdf', 'pagina-patrimonial-cbm-sp');
  expect(onExported).toHaveBeenCalledWith('Arquivo exportado.');
});

test('close discards prepared inventory and exportAll does nothing without prepared data', async () => {
  const onExported = jest.fn();
  const { result } = renderHook(() => useInventoryExport({ onError: jest.fn(), onExported }));

  act(() => result.current.exportAll('csv'));
  expect(mockDownloadInventory).not.toHaveBeenCalled();
  expect(onExported).not.toHaveBeenCalled();

  await act(async () => result.current.prepare());
  act(() => result.current.close());

  expect(result.current.items).toBeNull();
});
