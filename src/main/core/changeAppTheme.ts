import { getUserSettings, saveUserSettings } from '@main/db/queries/settings';
import { nativeTheme } from 'electron';

import logger from '../logger';
import { dataUpdateEvent, mainWindow } from '../main';

const applyAppTheme = async (theme: AppTheme | undefined, notifyRenderer: boolean) => {
  const { isDarkMode } = await getUserSettings();
  logger.debug(`Theme update requested`, { theme });

  const updatedIsDarkMode =
    theme === undefined
      ? !isDarkMode
      : theme === 'light'
        ? false
        : theme === 'dark'
          ? true
          : nativeTheme.shouldUseDarkColors;
  const updatedUseSystemTheme = theme === 'system';

  if (notifyRenderer && mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
    mainWindow.webContents.send('app/systemThemeChange', updatedIsDarkMode, updatedUseSystemTheme);
  }

  await saveUserSettings({ isDarkMode: updatedIsDarkMode, useSystemTheme: updatedUseSystemTheme });

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(updatedIsDarkMode ? '#212226' : '#FFFFFF');
  }
  dataUpdateEvent('userData/theme');
};

let pendingThemeUpdate: Promise<void> = Promise.resolve();

const changeAppTheme = (theme?: AppTheme, notifyRenderer = true): Promise<void> => {
  const update = pendingThemeUpdate.then(() => applyAppTheme(theme, notifyRenderer));
  pendingThemeUpdate = update.catch(() => undefined);
  return update;
};

export default changeAppTheme;
