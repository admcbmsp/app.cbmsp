import { act, renderHook, waitFor } from '@testing-library/react';
import { listAllInventory } from '../../services/api';
import { useInventoryQuery } from './useInventoryQuery';

jest.mock('../../services/api', () => ({ listAllInventory: jest.fn() }));
const mockListAllInventory = listAllInventory as jest.MockedFunction<typeof listAllInventory>;

const createOptions = (overrides: Partial<Parameters<typeof useInventoryQuery>[0]> = {}) => ({
  userId: 'user-1',
  userRole: 'reader' as const,
  refreshKey: 0,
  onError: jest.fn(),
  ...overrides,
});

beforeEach(() => {
  mockListAllInventory.mockReset();
  mockListAllInventory.mockResolvedValue([]);
});

test('loads all physical items once without sending the catalog search to the API', async () => {
  const { result } = renderHook(() => useInventoryQuery(createOptions()));
  await waitFor(() => expect(result.current.loading).toBe(false));

  expect(mockListAllInventory).toHaveBeenCalledWith({}, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(result.current.filters).toEqual({ q: '', status: '', operationalStatus: '' });
});

test('updates catalog search locally without refetching physical items', async () => {
  const { result } = renderHook(() => useInventoryQuery(createOptions()));
  await waitFor(() => expect(mockListAllInventory).toHaveBeenCalledTimes(1));

  act(() => result.current.changeFilter('q', 'Gerador'));
  expect(result.current.filters.q).toBe('Gerador');
  expect(result.current.hasFilters).toBe(true);
  expect(mockListAllInventory).toHaveBeenCalledTimes(1);

  act(() => result.current.clearFilters());
  expect(result.current.filters.q).toBe('');
  expect(result.current.hasFilters).toBe(false);
  expect(mockListAllInventory).toHaveBeenCalledTimes(1);
});

test('reports inventory query failures', async () => {
  const failure = new Error('Inventory unavailable.');
  mockListAllInventory.mockRejectedValue(failure);
  const options = createOptions();
  const { result } = renderHook(() => useInventoryQuery(options));

  await waitFor(() => expect(result.current.error).toBe(failure.message));
  expect(result.current.items).toEqual([]);
  expect(options.onError).toHaveBeenCalledWith(failure);
  expect(result.current.loading).toBe(false);
});

test('aborts a stale inventory request on unmount', async () => {
  mockListAllInventory.mockImplementation(() => new Promise(() => undefined));
  const { result, unmount } = renderHook(() => useInventoryQuery(createOptions()));
  await waitFor(() => expect(mockListAllInventory).toHaveBeenCalledTimes(1));
  const signal = mockListAllInventory.mock.calls[0][1]?.signal;

  unmount();
  expect(signal?.aborted).toBe(true);
});
