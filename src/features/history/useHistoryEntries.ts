import { useEffect, useState } from 'react';
import { listAllHistory } from '../../services/api';
import type { InventoryHistoryEntryDto as InventoryHistoryEntry } from '../../services/api/dto';
import { errorText } from '../shared/display';

export function useHistoryEntries(itemId: string | undefined, onApiError: (error: unknown) => void) {
  const [entries, setEntries] = useState<InventoryHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!itemId) {
      setEntries([]);
      setError('');
      setLoading(false);
      return;
    }

    let current = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    listAllHistory(itemId, { signal: controller.signal })
      .then((result) => {
        if (current) setEntries(result);
      })
      .catch((failure: unknown) => {
        if (current && !controller.signal.aborted) {
          setEntries([]);
          setError(errorText(failure));
          onApiError(failure);
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
      controller.abort();
    };
  }, [itemId, onApiError]);

  return { entries, loading, error };
}
