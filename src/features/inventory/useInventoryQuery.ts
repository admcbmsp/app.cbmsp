import { useEffect, useState } from 'react';
import { listInventory } from '../../services/api';
import type {
  ApiAppUserDto as AppUser,
  InventoryItemDto as InventoryItem,
  PagedResultDto as PagedResult,
  UserPreferencesDto,
  UserPreferencesPatchDto,
} from '../../services/api/dto';
import type { ItemStatus, OperationalStatus } from '../../types/domain';
import { errorText } from '../shared/display';

export interface InventoryFilters {
  q: string;
  status: ItemStatus | '';
  operationalStatus: OperationalStatus | '';
  sgb: string;
  eb: string;
  internalLocation: string;
}

type InventoryFilterKey = keyof InventoryFilters;

interface UseInventoryQueryOptions {
  userId: string;
  userRole: AppUser['role'];
  selectedEbPreference: string | null;
  refreshKey: number;
  onError: (error: unknown) => void;
  savePreferences: (patch: UserPreferencesPatchDto) => Promise<UserPreferencesDto>;
}

const emptyFilters: InventoryFilters = {
  q: '',
  status: '',
  operationalStatus: '',
  sgb: '',
  eb: '',
  internalLocation: '',
};

export function useInventoryQuery({
  userId,
  userRole,
  selectedEbPreference,
  refreshKey,
  onError,
  savePreferences,
}: UseInventoryQueryOptions) {
  const [filters, setFilters] = useState<InventoryFilters>(() => ({
    ...emptyFilters,
    eb: selectedEbPreference ?? '',
  }));
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<PagedResult<InventoryItem> | null>(null);
  const [loadedRole, setLoadedRole] = useState<AppUser['role'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const currentResult = loadedRole === userRole ? result : null;
  const items = currentResult?.items ?? [];
  const hasFilters = Object.values(filters).some(Boolean);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      setResult(null);
      setLoadedRole(null);
      listInventory({ ...filters, page, size: 25 }, { signal: controller.signal })
        .then((response) => {
          if (active) {
            setResult(response);
            setLoadedRole(userRole);
          }
        })
        .catch((failure: unknown) => {
          if (active && !controller.signal.aborted) {
            setResult(null);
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
  }, [filters, page, refreshKey, userId, userRole, onError]);

  useEffect(() => {
    const eb = selectedEbPreference ?? '';
    setFilters((current) => current.eb === eb ? current : { ...current, eb });
  }, [userId, selectedEbPreference]);

  useEffect(() => {
    const selectedEb = filters.eb.trim() || null;
    if (selectedEb === selectedEbPreference) return undefined;
    const timer = window.setTimeout(() => {
      void savePreferences({ inventory: { selectedEb } }).catch(() => undefined);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [filters.eb, selectedEbPreference, savePreferences]);

  const changeFilter = (key: InventoryFilterKey, value: string) => {
    setFilters((current) => {
      switch (key) {
        case 'q': return { ...current, q: value };
        case 'status': return { ...current, status: value as ItemStatus | '' };
        case 'operationalStatus': return { ...current, operationalStatus: value as OperationalStatus | '' };
        case 'sgb': return { ...current, sgb: value };
        case 'eb': return { ...current, eb: value };
        case 'internalLocation': return { ...current, internalLocation: value };
        default: return current;
      }
    });
    setPage(0);
  };

  const clearFilters = () => {
    setFilters(emptyFilters);
    setPage(0);
  };

  return {
    filters,
    page,
    setPage,
    currentResult,
    items,
    loading,
    error,
    hasFilters,
    changeFilter,
    clearFilters,
  };
}
