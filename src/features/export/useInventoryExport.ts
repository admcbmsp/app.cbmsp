import { useCallback, useState } from 'react';
import { listAllInventory } from '../../services/api';
import type { InventoryItemDto as InventoryItem } from '../../services/api/dto';
import { defaultColumns } from '../inventory/inventory.constants';
import type { ColumnKey } from '../inventory/inventory.types';
import { downloadInventory } from './exportInventory';

interface UseInventoryExportOptions {
  onError: (error: unknown) => void;
  onExported: (message: string) => void;
}

export function useInventoryExport({ onError, onExported }: UseInventoryExportOptions) {
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [loading, setLoading] = useState(false);

  const prepare = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await listAllInventory());
    } catch (error) {
      onError(error);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  const close = useCallback(() => setItems(null), []);

  const exportAll = useCallback((format: 'csv' | 'pdf') => {
    if (!items) return;
    onExported(downloadInventory(items, defaultColumns, format, 'almoxarifado-cbm-sp'));
    setItems(null);
  }, [items, onExported]);

  const exportPage = useCallback((pageItems: InventoryItem[], keys: ColumnKey[]) => {
    onExported(downloadInventory(pageItems, keys, 'pdf', 'pagina-patrimonial-cbm-sp'));
  }, [onExported]);

  return { items, loading, prepare, close, exportAll, exportPage };
}
