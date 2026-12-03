import { useEffect, useState } from 'react';
import { listAllInventory } from '../../services/api';
import type {
  ApiAppUserDto as AppUser,
  InventoryItemDto as InventoryItem,
} from '../../services/api/dto';
import type { ItemStatus, OperationalStatus } from '../../types/domain';
import { errorText } from '../shared/display';
import { visibleItemsForRole } from '../../utils/inventory';

export interface InventoryFilters {
  q: string;
  status: ItemStatus | '';
  operationalStatus: OperationalStatus | '';
}

type InventoryFilterKey = keyof InventoryFilters;

interface UseInventoryQueryOptions {
  userId: string;
  userRole: AppUser['role'];
  refreshKey: number;
  onError: (error: unknown) => void;
}

const emptyFilters: InventoryFilters = {
  q: '',
  status: '',
  operationalStatus: '',
};

export function useInventoryQuery({
  userId,
  userRole,
  refreshKey,
  onError,
}: UseInventoryQueryOptions) {
  const [filters, setFilters] = useState<InventoryFilters>(emptyFilters);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loadedRole, setLoadedRole] = useState<AppUser['role'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const visibleItems = loadedRole === userRole ? visibleItemsForRole(items, userRole) : [];
  const hasFilters = Object.values(filters).some(Boolean);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      setItems([]);
      setLoadedRole(null);
      listAllInventory({}, { signal: controller.signal })
        .then((response) => {
          if (active) {
            setItems(response);
            setLoadedRole(userRole);
          }
        })
        .catch((failure: unknown) => {
          if (active && !controller.signal.aborted) {
            setItems([]);
            setLoadedRole(null);
            setError(errorText(failure));
            onError(failure);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [refreshKey, userId, userRole, onError]);


  const changeFilter = (key: InventoryFilterKey, value: string) => {
    setFilters((current) => {
      switch (key) {
        case 'q': return { ...current, q: value };
        case 'status': return { ...current, status: value as ItemStatus | '' };
        case 'operationalStatus': return { ...current, operationalStatus: value as OperationalStatus | '' };
        default: return current;
      }
    });
  };

  const clearFilters = () => {
    setFilters(emptyFilters);
  };

  return {
    filters,
    items: visibleItems,
    loading,
    error,
    hasFilters,
    changeFilter,
    clearFilters,
  };
}
