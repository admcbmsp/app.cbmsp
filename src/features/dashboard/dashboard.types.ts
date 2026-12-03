import type {
  ApiAppUserDto as AppUser,
  DashboardCardId,
  DashboardViewSnapshotDto,
  InventoryItemDto as InventoryItem,
  InventoryTypeDto,
  UserPreferencesDto,
  UserPreferencesPatchDto,
} from '../../services/api/dto';

export type { DashboardCardId, DashboardViewSnapshotDto };

export interface DashboardCardDefinition {
  id: DashboardCardId;
  label: string;
}

export interface DashboardProps {
  user: AppUser;
  items?: InventoryItem[];
  loading?: boolean;
  refreshKey?: number;
  onApiError?: (error: unknown) => void;
  preferences?: UserPreferencesDto;
  savePreferences?: (patch: UserPreferencesPatchDto) => Promise<UserPreferencesDto>;
  pendingTypes?: InventoryTypeDto[];
  openHistory: (item: InventoryItem) => void;
  approveType?: (type: InventoryTypeDto) => void;
  rejectType?: (type: InventoryTypeDto) => void;
}
