import { act, renderHook, waitFor } from '@testing-library/react';
import { listInventory } from '../../services/api';
import type { InventoryItemDto, PagedResultDto } from '../../services/api/dto';
import { useInventoryQuery } from './useInventoryQuery';

jest.mock('../../services/api', () => ({
  listInventory: jest.fn(),
}));

const mockListInventory = listInventory as jest.MockedFunction<typeof listInventory>;

const emptyPage: PagedResultDto<InventoryItemDto> = {
  items: [],
  page: 0,
  size: 25,
  totalItems: 0,
  totalPages: 0,
};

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
  mockListInventory.mockReset();
  mockListInventory.mockResolvedValue(emptyPage);
});

test('loads the first page with the selected EB preference', async () => {
  const options = createOptions({ selectedEbPreference: 'Central' });
  const { result } = renderHook(() => useInventoryQuery(options));

  await waitFor(() => expect(result.current.currentResult).toEqual(emptyPage));

  expect(result.current.filters.eb).toBe('Central');
  expect(mockListInventory).toHaveBeenCalledWith(
    expect.objectContaining({ eb: 'Central', page: 0, size: 25 }),
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  expect(result.current.loading).toBe(false);
});

test('resets pagination when filters change and clears all filters together', async () => {
  const { result } = renderHook(() => useInventoryQuery(createOptions()));
  await waitFor(() => expect(mockListInventory).toHaveBeenCalledTimes(1));

  act(() => result.current.setPage(2));
  await waitFor(() => expect(mockListInventory).toHaveBeenLastCalledWith(
    expect.objectContaining({ page: 2 }),
    expect.anything(),
  ));

  act(() => result.current.changeFilter('q', 'capacete'));
  await waitFor(() => expect(mockListInventory).toHaveBeenLastCalledWith(
    expect.objectContaining({ q: 'capacete', page: 0 }),
    expect.anything(),
  ));
  expect(result.current.page).toBe(0);
  expect(result.current.hasFilters).toBe(true);

  act(() => result.current.clearFilters());
  await waitFor(() => expect(mockListInventory).toHaveBeenLastCalledWith(
    expect.objectContaining({ q: '', eb: '', page: 0 }),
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
  mockListInventory.mockRejectedValue(failure);
  const options = createOptions();
  const { result } = renderHook(() => useInventoryQuery(options));

  await waitFor(() => expect(result.current.error).toBe(failure.message));

  expect(result.current.currentResult).toBeNull();
  expect(options.onError).toHaveBeenCalledWith(failure);
  expect(result.current.loading).toBe(false);
});

test('aborts a stale query when the filter changes', async () => {
  mockListInventory.mockImplementation(() => new Promise(() => undefined));
  const { result, unmount } = renderHook(() => useInventoryQuery(createOptions()));
  await waitFor(() => expect(mockListInventory).toHaveBeenCalledTimes(1));
  const oldSignal = mockListInventory.mock.calls[0][1]?.signal;

  act(() => result.current.changeFilter('q', 'ferramenta'));
  await waitFor(() => expect(mockListInventory).toHaveBeenCalledTimes(2));

  expect(oldSignal?.aborted).toBe(true);
  const currentSignal = mockListInventory.mock.calls[1][1]?.signal;
  unmount();
  expect(currentSignal?.aborted).toBe(true);
});
