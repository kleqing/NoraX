import { setPlayerAlwaysOnTop } from '@main/utils/setPlayerAlwaysOnTop';
import { describe, expect, it, vi } from 'vitest';

describe('Mini Player native pinning', () => {
  it('avoids the Windows taskbar repositioning path when enabling, and unpins normally', () => {
    let pinned = false;
    const window = {
      setAlwaysOnTop: vi.fn((enabled: boolean, level?: string) => {
        // Regression observed on Windows: default/floating is demoted by the
        // taskbar placement path, whereas normal keeps native topmost ordering.
        pinned = enabled && level === 'normal';
      })
    };
    setPlayerAlwaysOnTop(window, true, 'win32');
    expect(pinned).toBe(true);
    setPlayerAlwaysOnTop(window, false, 'win32');
    expect(pinned).toBe(false);
  });

  it.each(['darwin', 'linux'] as const)('uses the native default level on %s', (platform) => {
    const window = { setAlwaysOnTop: vi.fn() };
    setPlayerAlwaysOnTop(window, true, platform);
    expect(window.setAlwaysOnTop).toHaveBeenCalledExactlyOnceWith(true);
  });
});
