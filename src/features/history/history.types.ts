import type {
  InventoryHistoryEntryDto as InventoryHistoryEntry,
  InventoryItemDto as InventoryItem,
  InventoryTypeDto,
  InventoryTypeHistoryEntryDto,
} from '../../services/api/dto';

export interface HistoryDrawerProps {
  item: InventoryItem | null;
  entries: InventoryHistoryEntry[];
  loading: boolean;
  error: string;
  close: () => void;
  type?: InventoryTypeDto | null;
  typeEntries?: InventoryTypeHistoryEntryDto[];
  typeHistoryLoading?: boolean;
  typeHistoryError?: string;
}
