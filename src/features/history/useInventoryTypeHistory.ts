import { useEffect, useState } from 'react';
import { listAllInventoryTypeHistory } from '../../services/api';
import type { InventoryTypeHistoryEntryDto } from '../../services/api/dto';
import { errorText } from '../shared/display';

export function useInventoryTypeHistory(
  typeId: string | undefined,
  onApiError: (error: unknown) => void,
) {
  const [entries, setEntries] = useState<InventoryTypeHistoryEntryDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!typeId) {
      setEntries([]);
      setError('');
      setLoading(false);
      return undefined;
    }

    let current = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    listAllInventoryTypeHistory(typeId, { signal: controller.signal })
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
  }, [typeId, onApiError]);

  return { entries, loading, error };
}
