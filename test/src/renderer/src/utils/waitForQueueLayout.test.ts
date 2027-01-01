import { waitForQueueLayout } from '@renderer/utils/waitForQueueLayout';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let frames: Map<number, FrameRequestCallback>;
let nextId: number;
beforeEach(() => {
  frames = new Map();
  nextId = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback);
    return nextId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('getComputedStyle', (row: { visibility: string }) => ({
    visibility: row.visibility
  }));
});
afterEach(() => vi.unstubAllGlobals());

function tick() {
  const batch = [...frames.values()];
  frames.clear();
  batch.forEach((callback) => callback(0));
}
function scroller(top = 180, viewport = 300, total = 1200) {
  const row = { visibility: 'visible' };
  const element = {
    isConnected: true,
    clientHeight: viewport,
    scrollHeight: total,
    scrollTop: top,
    querySelector: vi.fn(() => row)
  };
  return { row, element, dom: element as unknown as HTMLElement };
}

describe('Queue entrance preparation', () => {
  it('waits for a mounted, measured and visible centered row before revealing the page', () => {
    const target = scroller();
    let mounted: HTMLElement | null = null;
    const ready = vi.fn();
    const cleanup = waitForQueueLayout(() => mounted, 20, 5, ready);
    tick();
    mounted = target.dom;
    target.element.scrollHeight = 300;
    tick();
    target.element.scrollHeight = 1200;
    target.row.visibility = 'hidden';
    tick();
    tick();
    expect(ready).not.toHaveBeenCalled();
    target.row.visibility = 'visible';
    tick();
    expect(ready).not.toHaveBeenCalled();
    tick();
    expect(ready).toHaveBeenCalledOnce();
    expect(target.element.querySelector).toHaveBeenCalledWith('[data-index="5"]');
    expect(frames.size).toBe(0);
    // No lingering observer/poller or automatic recentering after entry.
    target.element.scrollTop = 700;
    tick();
    expect(target.element.scrollTop).toBe(700);
    expect(ready).toHaveBeenCalledOnce();
    cleanup();
  });

  it('does not reveal a viewport that is still moving into position', () => {
    const target = scroller();
    const ready = vi.fn();
    const cleanup = waitForQueueLayout(() => target.dom, 20, 5, ready);
    tick();
    target.element.scrollTop = 120;
    tick();
    target.element.scrollTop = 180;
    tick();
    expect(ready).not.toHaveBeenCalled();
    tick();
    expect(ready).toHaveBeenCalledOnce();
    cleanup();
  });

  it.each([
    { count: 20, index: 0, top: 0, height: 1200 },
    { count: 20, index: 19, top: 900, height: 1200 },
    { count: 2, index: 1, top: 0, height: 300 }
  ])(
    'accepts clamping at the start/end or in a short queue ($count/$index)',
    ({ count, index, top, height }) => {
      const target = scroller(top, 300, height);
      const ready = vi.fn();
      const cleanup = waitForQueueLayout(() => target.dom, count, index, ready);
      tick();
      tick();
      expect(ready).toHaveBeenCalledOnce();
      expect(target.element.scrollTop).toBe(top);
      cleanup();
    }
  );

  it('cancels pending preparation when navigating away', () => {
    const ready = vi.fn();
    const cleanup = waitForQueueLayout(() => null, 20, 5, ready);
    tick();
    cleanup();
    tick();
    expect(ready).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  });

  it('does not wait for a list when the queue is empty', () => {
    const ready = vi.fn();
    waitForQueueLayout(() => null, 0, 0, ready);
    expect(ready).toHaveBeenCalledOnce();
    expect(frames.size).toBe(0);
  });
});
