import type { ApiAppUserDto as AppUser, InventoryItemDto as InventoryItem } from '../../services/api/dto';
import type { AppPage } from '../../types/app';

export interface DashboardProps {
  user: AppUser;
  items: InventoryItem[];
  loading: boolean;
  navigate: (page: AppPage) => void;
  onViewPendingApprovals?: () => void;
  openHistory: (item: InventoryItem) => void;
  approve: (item: InventoryItem) => void;
  reject: (item: InventoryItem) => void;
  create: () => void;
}
