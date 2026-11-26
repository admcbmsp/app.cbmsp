import { act, renderHook, waitFor } from '@testing-library/react';
import { listAllInventory } from '../../services/api';
import { useInventoryQuery } from './useInventoryQuery';

jest.mock('../../services/api', () => ({
  listAllInventory: jest.fn(),
}));

const mockListAllInventory = listAllInventory as jest.MockedFunction<typeof listAllInventory>;

const createOptions = (overrides: Partial<Parameters<typeof useInventoryQuery>[0]> = {}) => ({
  userId: 'user-1',
  userRole: 'reader' as const,
  selectedEbPreference: null,
  refreshKey: 0,
  onError: jest.fn(),
  savePreferences: jest.fn().mockResolvedValue({}),
  ...overrides,
});

beforeEach(() => {
  mockListAllInventory.mockReset();
  mockListAllInventory.mockResolvedValue([]);
});

test('loads all matching items with the selected EB preference', async () => {
  const options = createOptions({ selectedEbPreference: 'Central' });
  const { result } = renderHook(() => useInventoryQuery(options));

  await waitFor(() => expect(result.current.loading).toBe(false));

  expect(result.current.filters.eb).toBe('Central');
  expect(mockListAllInventory).toHaveBeenCalledWith(
    expect.objectContaining({ eb: 'Central' }),
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  expect(result.current.items).toEqual([]);
});

test('applies filters and clears them together', async () => {
  const { result } = renderHook(() => useInventoryQuery(createOptions()));
  await waitFor(() => expect(mockListAllInventory).toHaveBeenCalledTimes(1));

  act(() => result.current.changeFilter('q', 'capacete'));
  await waitFor(() => expect(mockListAllInventory).toHaveBeenLastCalledWith(
    expect.objectContaining({ q: 'capacete' }),
    expect.anything(),
  ));
  expect(result.current.hasFilters).toBe(true);

  act(() => result.current.clearFilters());
  await waitFor(() => expect(mockListAllInventory).toHaveBeenLastCalledWith(
    expect.objectContaining({ q: '', eb: '' }),
    expect.anything(),
  ));
  expect(result.current.hasFilters).toBe(false);
  expect(result.current.filters).toEqual({
    q: '',
    status: '',
    operationalStatus: '',
    sgb: '',
    eb: '',
    internalLocation: '',
  });
});

test('persists selected EB changes through user preferences', async () => {
  const options = createOptions({ selectedEbPreference: 'Central' });
  const { result } = renderHook(() => useInventoryQuery(options));
  await waitFor(() => expect(result.current.filters.eb).toBe('Central'));

  act(() => result.current.changeFilter('eb', 'Holambra'));

  await waitFor(() => expect(options.savePreferences).toHaveBeenCalledWith({
    inventory: { selectedEb: 'Holambra' },
  }), { timeout: 1500 });
});

test('reports inventory query failures', async () => {
  const failure = new Error('Inventário indisponível.');
  mockListAllInventory.mockRejectedValue(failure);
  const options = createOptions();
  const { result } = renderHook(() => useInventoryQuery(options));

  await waitFor(() => expect(result.current.error).toBe(failure.message));

  expect(result.current.items).toEqual([]);
  expect(options.onError).toHaveBeenCalledWith(failure);
  expect(result.current.loading).toBe(false);
});

test('aborts a stale query when the filter changes', async () => {
  mockListAllInventory.mockImplementation(() => new Promise(() => undefined));
  const { result, unmount } = renderHook(() => useInventoryQuery(createOptions()));
  await waitFor(() => expect(mockListAllInventory).toHaveBeenCalledTimes(1));
  const oldSignal = mockListAllInventory.mock.calls[0][1]?.signal;

  act(() => result.current.changeFilter('q', 'ferramenta'));
  await waitFor(() => expect(mockListAllInventory).toHaveBeenCalledTimes(2));

  expect(oldSignal?.aborted).toBe(true);
  const currentSignal = mockListAllInventory.mock.calls[1][1]?.signal;
  unmount();
  expect(currentSignal?.aborted).toBe(true);
});
