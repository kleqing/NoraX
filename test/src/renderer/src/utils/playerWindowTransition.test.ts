import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@renderer/utils/imageMotion', () => ({ canAnimateImageLoad: () => true }));
import {
  playerWindowType,
  preparePlayerWindow,
  revealPlayerWindow
} from '@renderer/utils/playerWindowTransition';

let id = 0;
let finish: ReturnType<typeof vi.fn>;
let frames: FrameRequestCallback[];
beforeEach(() => {
  vi.useFakeTimers();
  frames = [];
  finish = vi.fn(async () => {});
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal('window', {
    api: {
      windowControls: {
        changePlayerType: vi.fn(async () => ++id),
        finishPlayerTypeChange: finish
      }
    }
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('player route paint handshake', () => {
  it('distinguishes the native Mini mode from full-window and library views', () => {
    expect(playerWindowType('/mini-player')).toBe('mini');
    expect(playerWindowType('/mini-player/')).toBe('mini');
    expect(playerWindowType('/fullscreen-player')).toBe('normal');
    expect(playerWindowType('/main-player/songs')).toBe('normal');
  });

  it('waits for destination frames before revealing the native window', async () => {
    await preparePlayerWindow('/mini-player');
    const reveal = revealPlayerWindow();
    expect(finish).not.toHaveBeenCalled();
    frames.shift()!(0);
    expect(finish).not.toHaveBeenCalled();
    frames.shift()!(16);
    await reveal;
    expect(finish).toHaveBeenCalledExactlyOnceWith(id);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not reveal a superseded destination after its paint callback arrives late', async () => {
    await preparePlayerWindow('/mini-player');
    const oldReveal = revealPlayerWindow();
    await preparePlayerWindow('/main-player/home');
    frames.shift()!(0);
    frames.shift()!(16);
    await oldReveal;
    expect(finish).not.toHaveBeenCalled();
    const reveal = revealPlayerWindow();
    frames.shift()!(32);
    frames.shift()!(48);
    await reveal;
    expect(finish).toHaveBeenCalledExactlyOnceWith(id);
  });

  it('uses a bounded wait if requestAnimationFrame is throttled', async () => {
    await preparePlayerWindow('/main-player/home');
    const reveal = revealPlayerWindow();
    await vi.advanceTimersByTimeAsync(120);
    await reveal;
    expect(finish).toHaveBeenCalledExactlyOnceWith(id);
  });
});
