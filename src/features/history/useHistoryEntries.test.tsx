import { act, renderHook, waitFor } from '@testing-library/react';
import { listAllHistory } from '../../services/api';
import type { InventoryHistoryEntryDto } from '../../services/api/dto';
import { useHistoryEntries } from './useHistoryEntries';

jest.mock('../../services/api', () => ({
  listAllHistory: jest.fn(),
}));

const mockListAllHistory = listAllHistory as jest.MockedFunction<typeof listAllHistory>;

const entries: InventoryHistoryEntryDto[] = [{
  id: 'history-1',
  action: 'edited',
  userId: 'user-1',
  userName: 'Mariana Costa',
  timestamp: '2026-01-01T10:00:00Z',
  summary: 'Local atualizado',
}];

beforeEach(() => {
  mockListAllHistory.mockReset();
  mockListAllHistory.mockResolvedValue(entries);
});

test('loads history entries for the selected inventory item', async () => {
  const onApiError = jest.fn();
  const { result } = renderHook(() => useHistoryEntries('item-1', onApiError));

  await waitFor(() => expect(result.current.loading).toBe(false));

  expect(mockListAllHistory).toHaveBeenCalledWith('item-1', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  expect(result.current.entries).toEqual(entries);
  expect(result.current.error).toBe('');
  expect(onApiError).not.toHaveBeenCalled();
});

test('clears history and skips the request when no item is selected', async () => {
  const onApiError = jest.fn();
  const { result, rerender } = renderHook(
    ({ itemId }: { itemId?: string }) => useHistoryEntries(itemId, onApiError),
    { initialProps: { itemId: 'item-1' as string | undefined } },
  );

  await waitFor(() => expect(result.current.entries).toEqual(entries));
  rerender({ itemId: undefined });

  expect(result.current.entries).toEqual([]);
  expect(result.current.error).toBe('');
  expect(result.current.loading).toBe(false);
  expect(mockListAllHistory).toHaveBeenCalledTimes(1);
});

test('reports history loading failures', async () => {
  const failure = new Error('Histórico indisponível.');
  const onApiError = jest.fn();
  mockListAllHistory.mockRejectedValue(failure);

  const { result } = renderHook(() => useHistoryEntries('item-1', onApiError));

  await waitFor(() => expect(result.current.error).toBe(failure.message));
  expect(result.current.entries).toEqual([]);
  expect(onApiError).toHaveBeenCalledWith(failure);
});

test('aborts an old history request when the selected item changes', async () => {
  const pendingResolvers: Array<(value: InventoryHistoryEntryDto[]) => void> = [];
  mockListAllHistory.mockImplementation(() => new Promise((resolve) => {
    pendingResolvers.push(resolve);
  }));
  const onApiError = jest.fn();
  const { rerender, result } = renderHook(
    ({ itemId }: { itemId: string }) => useHistoryEntries(itemId, onApiError),
    { initialProps: { itemId: 'item-1' } },
  );
  const oldSignal = mockListAllHistory.mock.calls[0][1]?.signal;

  rerender({ itemId: 'item-2' });
  expect(oldSignal?.aborted).toBe(true);
  expect(mockListAllHistory).toHaveBeenCalledTimes(2);

  await act(async () => pendingResolvers[0]([]));
  expect(onApiError).not.toHaveBeenCalled();
  expect(result.current.entries).toEqual([]);

  await act(async () => pendingResolvers[1](entries));
  expect(result.current.entries).toEqual(entries);
});
