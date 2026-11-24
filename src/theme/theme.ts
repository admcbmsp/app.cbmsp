export type ThemeMode = 'light' | 'dark';

const legacyThemeStorageKey = 'cbmsp-theme';

/** Reads the old device-local setting during the one-time migration to the API. */
export const getLegacyThemePreference = (): ThemeMode | null => {
  try {
    const storedTheme = window.localStorage.getItem(legacyThemeStorageKey);
    return storedTheme === 'dark' || storedTheme === 'light' ? storedTheme : null;
  } catch {
    return null;
  }
};

export const clearLegacyThemePreference = () => {
  try {
    window.localStorage.removeItem(legacyThemeStorageKey);
  } catch {
    // The backend preference remains authoritative if browser storage is unavailable.
  }
};

export const getSystemTheme = (): ThemeMode =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';

export const getInitialTheme = (): ThemeMode => getLegacyThemePreference() ?? getSystemTheme();

export const applyTheme = (theme: ThemeMode) => {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.style.colorScheme = theme;
};
