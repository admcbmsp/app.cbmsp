import type { ApiAppUserDto as AppUser, InventoryItemDto as InventoryItem } from '../../services/api/dto';
import type { InventoryTypeDto } from '../../services/api/dto';

export interface DashboardProps {
  user: AppUser;
  items: InventoryItem[];
  loading: boolean;
  pendingTypes?: InventoryTypeDto[];
  openHistory: (item: InventoryItem) => void;
  /** Opens the stock movement flow. */
  create: () => void;
  /** Opens the master type registration and approval flow. */
  createType?: () => void;
  approveType?: (type: InventoryTypeDto) => void;
  rejectType?: (type: InventoryTypeDto) => void;
}
