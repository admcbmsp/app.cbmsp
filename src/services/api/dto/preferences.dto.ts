export type ThemePreferenceDto = 'light' | 'dark';

/** User-owned interface defaults persisted by the backend. */
export interface UserPreferencesDto {
  theme?: ThemePreferenceDto | null;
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
