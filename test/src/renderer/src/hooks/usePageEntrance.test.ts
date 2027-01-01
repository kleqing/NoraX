import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({ cleanups: [] as Array<() => void> }));
vi.mock('react', () => ({
  useLayoutEffect: (effect: () => (() => void) | undefined) => {
    const cleanup = effect();
    if (cleanup) hooks.cleanups.push(cleanup);
  }
}));

import usePageEntrance from '@renderer/hooks/usePageEntrance';

let frame: FrameRequestCallback | undefined;
let reducedMotion = false;
beforeEach(() => {
  frame = undefined;
  reducedMotion = false;
  vi.stubGlobal('window', { matchMedia: () => ({ matches: reducedMotion }) });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    frame = undefined;
  });
});
afterEach(() => {
  hooks.cleanups.splice(0).forEach((cleanup) => cleanup());
  vi.unstubAllGlobals();
});

function page() {
  const style: Record<string, unknown> = {};
  style.removeProperty = (key: string) => {
    delete style[key];
  };
  const cancel = vi.fn();
  return { style, animate: vi.fn(() => ({ cancel })), cancel };
}

describe('page entrance lifecycle', () => {
  it('animates a ready player and leaves no persistent inline transform or opacity', () => {
    const element = page();
    usePageEntrance({ current: element as unknown as HTMLElement }, true);
    expect(element.style.opacity).toBe('0');
    frame!(0);
    expect(element.animate).toHaveBeenCalledOnce();
    expect(element.style.opacity).toBeUndefined();
    expect(element.style.transform).toBeUndefined();
    hooks.cleanups.splice(0).forEach((cleanup) => cleanup());
    expect(element.cancel).toHaveBeenCalledOnce();
  });

  it.each(['not ready', 'disabled', 'OS reduced motion'])(
    'keeps content visible when %s',
    (mode) => {
      reducedMotion = mode === 'OS reduced motion';
      const element = page();
      usePageEntrance(
        { current: element as unknown as HTMLElement },
        mode !== 'not ready',
        mode !== 'disabled'
      );
      expect(frame).toBeUndefined();
      expect(element.animate).not.toHaveBeenCalled();
      expect(element.style.opacity).toBeUndefined();
    }
  );

  it('cancels a pending entrance on unmount without leaving content hidden', () => {
    const element = page();
    usePageEntrance({ current: element as unknown as HTMLElement }, true);
    hooks.cleanups.splice(0).forEach((cleanup) => cleanup());
    expect(frame).toBeUndefined();
    expect(element.style.opacity).toBeUndefined();
    expect(element.style.transform).toBeUndefined();
  });
});
