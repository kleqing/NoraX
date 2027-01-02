import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  mkdirSync: vi.fn(),
  app: {
    setName: vi.fn(),
    setPath: vi.fn(),
    getPath: vi.fn(() => 'C:/test-appdata'),
    requestSingleInstanceLock: vi.fn(() => true),
    exit: vi.fn()
  }
}));
vi.mock('fs', () => ({ mkdirSync: mocks.mkdirSync }));
vi.mock('electron', () => ({ app: mocks.app }));

describe('early profile and single-instance guard', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv('NORAX_UAT_USER_DATA', '');
    mocks.app.requestSingleInstanceLock.mockReturnValue(true);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('anchors the legacy profile before acquiring its process lock', async () => {
    await import('../../../src/main/anchorUserData');
    expect(mocks.app.setName).toHaveBeenCalledWith('NoraX');
    expect(mocks.app.setPath).toHaveBeenCalledWith(
      'userData',
      path.join('C:/test-appdata', 'nora')
    );
    expect(mocks.app.setPath.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.app.requestSingleInstanceLock.mock.invocationCallOrder[0]
    );
    expect(mocks.app.exit).not.toHaveBeenCalled();
  });

  it('uses the isolated UAT profile for the same early guard', async () => {
    vi.stubEnv('NORAX_UAT_USER_DATA', '.uat-scroll/test-profile');
    await import('../../../src/main/anchorUserData');
    expect(mocks.mkdirSync).toHaveBeenCalledWith(path.resolve('.uat-scroll/test-profile'), {
      recursive: true
    });
    expect(mocks.app.setPath).toHaveBeenCalledWith(
      'userData',
      path.resolve('.uat-scroll/test-profile')
    );
    expect(mocks.app.requestSingleInstanceLock).toHaveBeenCalledOnce();
  });

  it('exits synchronously on a duplicate process before later imports can execute', async () => {
    mocks.app.requestSingleInstanceLock.mockReturnValue(false);
    const exit = new Error('process exited');
    mocks.app.exit.mockImplementationOnce(() => {
      throw exit;
    });
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      await expect(import('../../../src/main/anchorUserData')).rejects.toBe(exit);
      expect(mocks.app.exit).toHaveBeenCalledExactlyOnceWith(0);
    } finally {
      warning.mockRestore();
    }
  });
});
