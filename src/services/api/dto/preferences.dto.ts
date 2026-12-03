export type ThemePreferenceDto = 'light' | 'dark';

export type DashboardCardId =
  | 'active-items'
  | 'pending-type-count'
  | 'pending-types'
  | 'items-by-type'
  | 'recent-items';

export interface DashboardViewSnapshotDto {
  filters: {
    eb: string | null;
  };
  cards: DashboardCardId[];
}

export interface SavedDashboardViewDto {
  id: string;
  name: string;
  snapshot: DashboardViewSnapshotDto;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardPreferencesDto {
  views: SavedDashboardViewDto[];
  defaultViewId: string | null;
}

/** User-owned interface defaults persisted by the backend. */
export interface UserPreferencesDto {
  theme?: ThemePreferenceDto | null;
  dashboard?: DashboardPreferencesDto;
  inventory?: {
    selectedEb?: string | null;
  };
  tables?: {
    inventory?: {
      visibleColumns?: string[];
    };
  };
}

/** Partial updates are merged with the saved preferences on the server. */
export type UserPreferencesPatchDto = UserPreferencesDto;
