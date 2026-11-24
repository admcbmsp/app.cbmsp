import type {
  InventoryHistoryEntryDto as InventoryHistoryEntry,
  InventoryItemDto as InventoryItem,
} from '../../services/api/dto';

export interface HistoryDrawerProps {
  item: InventoryItem | null;
  entries: InventoryHistoryEntry[];
  loading: boolean;
  error: string;
  close: () => void;
}
