import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => ({
  cleanups: [] as Array<() => void>,
  subscribe: vi.fn(() => vi.fn())
}));
vi.mock('@renderer/index', () => ({ router: { subscribe: hooks.subscribe } }));
vi.mock('react', () => ({
  useRef: (value: unknown) => ({ current: value }),
  useState: (value: unknown) => [typeof value === 'function' ? value() : value, vi.fn()],
  useLayoutEffect: (effect: () => (() => void) | undefined) => {
    const cleanup = effect();
    if (cleanup) hooks.cleanups.push(cleanup);
  }
}));
vi.mock('@renderer/utils/scrollNavigation', async (original) => ({
  ...(await original<typeof import('@renderer/utils/scrollNavigation')>()),
  getScrollEntryKey: (page: string) => `${page}|test-entry`,
  shouldRestoreScroll: () => true
}));

import { useDetailPageScroll } from '@renderer/hooks/useDetailPageScroll';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';

const path = '/main-player/playlists/test';
const key = `${path}|test-entry`;
let resize: { callback: () => void; disconnect: ReturnType<typeof vi.fn> };
let mutations: { callback: () => void; disconnect: ReturnType<typeof vi.fn> };
let listeners: Map<string, (event: Event) => void>;

function element() {
  let top = 0;
  return {
    scrollHeight: 6000,
    clientHeight: 600,
    isConnected: true,
    firstElementChild: {},
    get scrollTop() {
      return top;
    },
    set scrollTop(value: number) {
      top = value;
    },
    scrollTo({ top: value }: { top: number }) {
      top = Math.min(value, Math.max(0, this.scrollHeight - this.clientHeight));
    },
    getClientRects: vi.fn(() => [{}]),
    addEventListener: (name: string, callback: (event: Event) => void) =>
      listeners.set(name, callback),
    removeEventListener: (name: string) => listeners.delete(name)
  };
}

beforeEach(() => {
  hooks.subscribe.mockClear();
  listeners = new Map();
  getScrollPositionStore('virtual').clear();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      callback: () => void;
      observe = vi.fn();
      disconnect = vi.fn();
      constructor(callback: () => void) {
        this.callback = callback;
        resize = { callback: this.callback, disconnect: this.disconnect };
      }
    }
  );
  vi.stubGlobal(
    'MutationObserver',
    class {
      callback: () => void;
      observe = vi.fn();
      disconnect = vi.fn();
      constructor(callback: () => void) {
        this.callback = callback;
        mutations = { callback: this.callback, disconnect: this.disconnect };
      }
    }
  );
});
afterEach(() => {
  hooks.cleanups.splice(0).forEach((cleanup) => cleanup());
  vi.unstubAllGlobals();
});

describe('detail restoration observers', () => {
  it('disconnects restoration observers once the saved offset is reached, while still saving scroll', () => {
    const target = element();
    getScrollPositionStore('virtual').set(key, 1234);
    useDetailPageScroll(
      path,
      { current: target as unknown as HTMLElement },
      true,
      path,
      false,
      'virtual'
    );
    expect(target.scrollTop).toBe(1234);
    expect(resize.disconnect).toHaveBeenCalledTimes(1);
    expect(mutations.disconnect).toHaveBeenCalledTimes(1);
    target.scrollTop = 1301;
    listeners.get('scroll')!(new Event('scroll'));
    expect(getScrollPositionStore('virtual').get(key)).toBe(1301);
  });

  it('keeps waiting when content is too short, then restores after late content arrives', () => {
    const target = element();
    target.scrollHeight = 1000;
    getScrollPositionStore('virtual').set(key, 1800);
    useDetailPageScroll(
      path,
      { current: target as unknown as HTMLElement },
      true,
      path,
      false,
      'virtual'
    );
    expect(target.scrollTop).toBe(400);
    expect(mutations.disconnect).not.toHaveBeenCalled();
    target.scrollHeight = 4000;
    mutations.callback();
    expect(target.scrollTop).toBe(1800);
    expect(resize.disconnect).toHaveBeenCalledTimes(1);
    expect(mutations.disconnect).toHaveBeenCalledTimes(1);
  });

  it('stops waiting on user scroll input, but ignores auxiliary Back buttons', () => {
    const target = element();
    target.scrollHeight = 1000;
    getScrollPositionStore('virtual').set(key, 1800);
    useDetailPageScroll(
      path,
      { current: target as unknown as HTMLElement },
      true,
      path,
      false,
      'virtual'
    );
    listeners.get('pointerdown')!({ type: 'pointerdown', button: 3 } as PointerEvent);
    expect(mutations.disconnect).not.toHaveBeenCalled();
    listeners.get('wheel')!(new Event('wheel'));
    expect(mutations.disconnect).toHaveBeenCalledTimes(1);
    expect(getScrollPositionStore('virtual').get(key)).toBe(400);
    target.scrollHeight = 4000;
    mutations.callback();
    expect(target.scrollTop).toBe(400);
  });

  it('does not replace a snapshot with the offset of a Suspense-hidden scroller', () => {
    const target = element();
    getScrollPositionStore('virtual').set(key, 1234);
    useDetailPageScroll(
      path,
      { current: target as unknown as HTMLElement },
      true,
      path,
      false,
      'virtual'
    );
    target.getClientRects.mockReturnValue([]);
    target.scrollTop = 0;
    listeners.get('scroll')!(new Event('scroll'));
    expect(getScrollPositionStore('virtual').get(key)).toBe(1234);
  });
});
