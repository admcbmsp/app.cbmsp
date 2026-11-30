import { useEffect, useState } from 'react';
import { listInventoryTypes } from '../../services/api';
import type { InventoryTypeDto } from '../../services/api/dto';

export function useInventoryTypes(
  query: string,
  onApiError: (error: unknown) => void,
  approvalStatus: 'pending' | 'approved' | 'rejected' = 'approved',
) {
  const [types, setTypes] = useState<InventoryTypeDto[]>([]);
  const [loading, setLoading] = useState(false);
  const normalizedQuery = query.trim();

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    if (normalizedQuery.length < 3) {
      setTypes([]);
      setLoading(false);
      return () => controller.abort();
    }

    setTypes([]);
    setLoading(true);
    const timer = window.setTimeout(() => {
      void listInventoryTypes(normalizedQuery, 0, 25, approvalStatus, { signal: controller.signal })
        .then((result) => {
          if (active) setTypes(result.items);
        })
        .catch((error: unknown) => {
          if (active && !(error instanceof DOMException && error.name === 'AbortError')) onApiError(error);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [approvalStatus, normalizedQuery, onApiError]);

  return { types, loading };
}
