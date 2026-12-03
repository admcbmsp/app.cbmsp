import { useEffect, useState } from 'react';
import { listAllInventory } from '../../services/api';
import type { ApiAppUserDto as AppUser, InventoryItemDto as InventoryItem } from '../../services/api/dto';
import { errorText } from '../shared/display';

interface UseDashboardInventoryOptions {
  active: boolean;
  userId?: string;
  userRole: AppUser['role'] | null;
  ebs?: readonly string[] | null;
  refreshKey: number;
  onApiError: (error: unknown) => void;
}

export function useDashboardInventory({ active, userId, userRole, ebs, refreshKey, onApiError }: UseDashboardInventoryOptions) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loadedRole, setLoadedRole] = useState<AppUser['role'] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!active || !userId || !userRole) {
      setItems([]);
      setLoadedRole(null);
      setLoading(false);
      setError('');
      return;
    }

    let current = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setItems([]);
    setLoadedRole(null);

    const selectedEbs = ebs?.map((eb) => eb.trim()).filter(Boolean) ?? [];
    listAllInventory(selectedEbs.length > 0 ? { eb: selectedEbs } : {}, { signal: controller.signal })
      .then((result) => {
        if (current) {
          setItems(result);
          setLoadedRole(userRole);
        }
      })
      .catch((failure: unknown) => {
        if (current && !controller.signal.aborted) {
          setItems([]);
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
  }, [active, userId, userRole, ebs, refreshKey, onApiError]);

  return { items, role: loadedRole, loading, error };
}
