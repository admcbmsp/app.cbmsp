import type { ApiAppUserDto as AppUser, InventoryItemDto as InventoryItem } from '../../services/api/dto';

export interface DashboardProps {
  user: AppUser;
  items: InventoryItem[];
  loading: boolean;
  openHistory: (item: InventoryItem) => void;
  approve: (item: InventoryItem) => void;
  reject: (item: InventoryItem) => void;
  create: () => void;
}
