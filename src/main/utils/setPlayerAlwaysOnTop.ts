import type { BrowserWindow } from 'electron';

export function setPlayerAlwaysOnTop(
  window: Pick<BrowserWindow, 'setAlwaysOnTop'>,
  enabled: boolean,
  platform: NodeJS.Platform = process.platform
) {
  // Electron's Windows "floating" level calls MoveBehindTaskBarIfNeeded on
  // activation. On this system that removes the native topmost flag. Keep the
  // normal Windows topmost ordering without that extra taskbar repositioning.
  // https://github.com/electron/electron/blob/v45.1.0/shell/browser/native_window_views.cc
  if (enabled && platform === 'win32') window.setAlwaysOnTop(true, 'normal');
  else window.setAlwaysOnTop(enabled);
}
