import { createPlayerWindowTransition } from '@main/utils/playerWindowTransition';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
  let opacity = 1;
  const window = {
    isDestroyed: () => false,
    getOpacity: () => opacity,
    setOpacity: vi.fn((value: number) => {
      opacity = value;
    })
  };
  return { window, transition: createPlayerWindowTransition(() => window) };
}

describe('concealed player window transitions', () => {
  it('finishes the exit fade before geometry work and stays hidden until paint is acknowledged', async () => {
    const { window, transition } = setup();
    const concealed = transition.begin(true);
    await vi.advanceTimersByTimeAsync(48);
    expect(window.getOpacity()).toBeGreaterThan(0);
    expect(window.getOpacity()).toBeLessThan(1);
    await vi.advanceTimersByTimeAsync(64);
    const id = await concealed;
    expect(window.getOpacity()).toBe(0);
    // This interval models rendering/layout work after the hidden resize.
    await vi.advanceTimersByTimeAsync(300);
    expect(window.getOpacity()).toBe(0);
    const shown = transition.finish(id);
    await vi.advanceTimersByTimeAsync(80);
    expect(window.getOpacity()).toBeGreaterThan(0);
    expect(window.getOpacity()).toBeLessThan(1);
    await vi.advanceTimersByTimeAsync(96);
    await shown;
    expect(window.getOpacity()).toBe(1);
    expect(transition.current()).toBeUndefined();
  });

  it('does not let an older route acknowledgement reveal a newer destination', async () => {
    const { window, transition } = setup();
    const first = await transition.begin(false);
    const second = await transition.begin(false);
    await transition.finish(first);
    expect(window.getOpacity()).toBe(0);
    expect(transition.current()).toBe(second);
    await transition.finish(second);
    expect(window.getOpacity()).toBe(1);
  });

  it('recovers visibility if navigation never acknowledges its destination', async () => {
    const { window, transition } = setup();
    await transition.begin(false);
    expect(window.getOpacity()).toBe(0);
    await vi.advanceTimersByTimeAsync(2500);
    expect(window.getOpacity()).toBe(1);
  });

  it('conceals and reveals immediately when motion is disabled', async () => {
    const { window, transition } = setup();
    const id = await transition.begin(false);
    expect(window.getOpacity()).toBe(0);
    await transition.finish(id);
    expect(window.getOpacity()).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
