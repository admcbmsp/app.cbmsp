import { act, renderHook, waitFor } from '@testing-library/react';
import { listAllInventory } from '../../services/api';
import type { InventoryItemDto } from '../../services/api/dto';
import { useDashboardInventory } from './useDashboardInventory';

jest.mock('../../services/api', () => ({
  listAllInventory: jest.fn(),
}));

const mockListAllInventory = listAllInventory as jest.MockedFunction<typeof listAllInventory>;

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
  sgb: '1º SGB',
  eb: 'Central',
  internalLocation: 'Sala 2',
  quantidade: 1,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
  lastTimeTouched: '2026-01-01T10:00:00Z',
};

beforeEach(() => {
  mockListAllInventory.mockReset();
  mockListAllInventory.mockResolvedValue([item]);
});

test('loads all inventory for the active user and exposes the loaded role', async () => {
  const onApiError = jest.fn();
  const { result } = renderHook(() => useDashboardInventory({
    active: true,
    userId: 'user-1',
    userRole: 'adm',
    refreshKey: 0,
    onApiError,
  }));

  await waitFor(() => expect(result.current.loading).toBe(false));

  expect(mockListAllInventory).toHaveBeenCalledWith({}, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(result.current.items).toEqual([item]);
  expect(result.current.role).toBe('adm');
  expect(result.current.error).toBe('');
  expect(onApiError).not.toHaveBeenCalled();
});

test('does not fetch while inactive and clears dashboard data when deactivated', async () => {
  const onApiError = jest.fn();
  const { result, rerender } = renderHook(
    ({ active }: { active: boolean }) => useDashboardInventory({
      active,
      userId: 'user-1',
      userRole: 'reader',
      refreshKey: 0,
      onApiError,
    }),
    { initialProps: { active: false } },
  );

  expect(mockListAllInventory).not.toHaveBeenCalled();
  rerender({ active: true });
  await waitFor(() => expect(result.current.items).toEqual([item]));
  rerender({ active: false });

  expect(result.current.items).toEqual([]);
  expect(result.current.role).toBeNull();
  expect(result.current.error).toBe('');
});

test('reports inventory loading failures', async () => {
  const failure = new Error('Falha ao carregar inventário.');
  const onApiError = jest.fn();
  mockListAllInventory.mockRejectedValue(failure);

  const { result } = renderHook(() => useDashboardInventory({
    active: true,
    userId: 'user-1',
    userRole: 'reader',
    refreshKey: 0,
    onApiError,
  }));

  await waitFor(() => expect(result.current.error).toBe(failure.message));
  expect(result.current.items).toEqual([]);
  expect(result.current.role).toBeNull();
  expect(onApiError).toHaveBeenCalledWith(failure);
});

test('aborts the inventory request when the dashboard becomes inactive', async () => {
  let resolveItems: ((items: InventoryItemDto[]) => void) | undefined;
  mockListAllInventory.mockImplementation(() => new Promise((resolve) => {
    resolveItems = resolve;
  }));
  const onApiError = jest.fn();
  const { rerender } = renderHook(
    ({ active }: { active: boolean }) => useDashboardInventory({
      active,
      userId: 'user-1',
      userRole: 'reader',
      refreshKey: 0,
      onApiError,
    }),
    { initialProps: { active: true } },
  );
  const signal = mockListAllInventory.mock.calls[0][1]?.signal;

  expect(signal?.aborted).toBe(false);
  rerender({ active: false });
  expect(signal?.aborted).toBe(true);

  await act(async () => resolveItems?.([]));
  expect(onApiError).not.toHaveBeenCalled();
});
