import type { BrowserWindow } from 'electron';

type TransitionWindow = Pick<BrowserWindow, 'getOpacity' | 'setOpacity' | 'isDestroyed'>;
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Keep geometry changes out of the visible Windows composition. The renderer
// acknowledges the destination's first painted frames before we reveal it.
export function createPlayerWindowTransition(getWindow: () => TransitionWindow, supported = true) {
  let generation = 0;
  let pending: { id: number; animate: boolean; opacity: number } | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;

  async function fade(id: number, target: number, duration: number) {
    const window = getWindow();
    if (!supported || window.isDestroyed() || pending?.id !== id) return;
    const from = window.getOpacity();
    const start = Date.now();
    do {
      if (window.isDestroyed() || pending?.id !== id) return;
      const progress = duration ? Math.min(1, (Date.now() - start) / duration) : 1;
      const eased = progress * progress * (3 - 2 * progress);
      window.setOpacity(from + (target - from) * eased);
      if (progress === 1) return;
      await delay(16);
    } while (pending?.id === id && !window.isDestroyed());
  }

  async function finish(id: number) {
    if (pending?.id !== id) return;
    clearTimeout(watchdog);
    const transition = pending;
    await fade(id, transition.opacity, transition.animate ? 160 : 0);
    if (pending?.id === id) pending = undefined;
  }

  return {
    current: () => pending?.id,
    async begin(animate: boolean) {
      const opacity = pending?.opacity ?? (supported ? getWindow().getOpacity() : 1);
      const id = ++generation;
      clearTimeout(watchdog);
      pending = { id, animate, opacity };
      await fade(id, 0, animate ? 90 : 0);
      // A cancelled navigation or crashed renderer must never strand the app
      // invisibly. Normal completion comes from the renderer's paint ack.
      watchdog = setTimeout(() => {
        void finish(id);
      }, 2500);
      watchdog.unref?.();
      return id;
    },
    finish
  };
}
