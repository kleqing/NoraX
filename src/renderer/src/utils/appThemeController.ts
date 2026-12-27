import { queryClient } from '@renderer/index';
import { settingsQuery } from '@renderer/queries/settings';

import { applyAppThemeToDocument, resolveAppTheme } from './appTheme';

const getCachedSettings = (): UserSettings | undefined =>
  queryClient.getQueryData<UserSettings>(settingsQuery.all.queryKey);

const getSystemPrefersDark = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false;

const getCurrentAppTheme = (): AppThemeData => {
  const settings = getCachedSettings();
  if (settings) {
    return {
      isDarkMode: settings.isDarkMode,
      useSystemTheme: settings.useSystemTheme
    };
  }

  return {
    isDarkMode:
      typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
    useSystemTheme: false
  };
};

export const applyAppThemeState = (nextTheme: AppThemeData): void => {
  const cachedSettings = getCachedSettings();
  const currentTheme: AppThemeData = cachedSettings
    ? {
        isDarkMode: cachedSettings.isDarkMode,
        useSystemTheme: cachedSettings.useSystemTheme
      }
    : getCurrentAppTheme();

  const themeChanged =
    currentTheme.isDarkMode !== nextTheme.isDarkMode ||
    currentTheme.useSystemTheme !== nextTheme.useSystemTheme;
  const documentChanged =
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark') !== nextTheme.isDarkMode;

  if (!themeChanged && !documentChanged) return;

  if (documentChanged) {
    applyAppThemeToDocument(nextTheme.isDarkMode);
  }

  if (cachedSettings && themeChanged) {
    queryClient.setQueryData<UserSettings>(settingsQuery.all.queryKey, {
      ...cachedSettings,
      isDarkMode: nextTheme.isDarkMode,
      useSystemTheme: nextTheme.useSystemTheme
    });
  }
};

export const syncAppThemeFromCache = (): void => {
  const settings = getCachedSettings();
  if (!settings) return;

  applyAppThemeState({
    isDarkMode: settings.isDarkMode,
    useSystemTheme: settings.useSystemTheme
  });
};

export const requestAppThemeChange = (theme?: AppTheme): void => {
  const nextTheme = resolveAppTheme(theme, getCurrentAppTheme(), getSystemPrefersDark());

  applyAppThemeState(nextTheme);

  // Toggle (undefined) is resolved in the renderer so rapid theme changes do not
  // depend on the main process reading the previous setting from the database.
  const themeForMainProcess: AppTheme =
    theme === 'system' ? 'system' : nextTheme.isDarkMode ? 'dark' : 'light';
  window.api.theme.changeAppTheme(themeForMainProcess);
};
