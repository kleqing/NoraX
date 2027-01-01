import { canAnimateImageLoad } from './imageMotion';

let generation = 0;
let pending: number | undefined;

export function playerWindowType(pathname: string): PlayerTypes {
  // Fullscreen Player is a full-window view, not a native window mode change.
  return /^\/mini-player\/?$/.test(pathname) ? 'mini' : 'normal';
}

export async function preparePlayerWindow(pathname: string, signal?: AbortSignal) {
  const request = ++generation;
  const id = await window.api.windowControls.changePlayerType(playerWindowType(pathname), {
    deferReveal: true,
    // Use the same app/OS/battery motion policy as artwork transitions.
    animate: canAnimateImageLoad()
  });
  if (request !== generation) return;
  pending = id;
  if (signal?.aborted) await revealPlayerWindow();
}

export async function revealPlayerWindow() {
  const id = pending;
  if (id === undefined) return;
  await new Promise<void>((resolve) => {
    const timeout = setTimeout(resolve, 120);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(timeout);
        resolve();
      })
    );
  });
  if (pending !== id) return;
  pending = undefined;
  await window.api.windowControls.finishPlayerTypeChange(id);
}
