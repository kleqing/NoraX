const ROW_HEIGHT = 60;

/** Wait for the virtualizer's initial centered window, without changing or saving scroll. */
export function waitForQueueLayout(
  getScroller: () => HTMLElement | null,
  itemCount: number,
  initialIndex: number,
  onReady: () => void
) {
  if (!itemCount) {
    onReady();
    return () => {};
  }
  const index = Math.max(0, Math.min(initialIndex, itemCount - 1));
  let frame = 0;
  let stableFrames = 0;
  let cancelled = false;
  const check = () => {
    if (cancelled) return;
    const element = getScroller();
    const row = element?.querySelector<HTMLElement>(`[data-index="${index}"]`);
    const viewport = element?.clientHeight ?? 0;
    const total = itemCount * ROW_HEIGHT;
    const target = Math.max(
      0,
      Math.min(total - viewport, index * ROW_HEIGHT + (ROW_HEIGHT - viewport) / 2)
    );
    const positioned =
      !!element?.isConnected &&
      viewport > 0 &&
      element.scrollHeight + 2 >= total &&
      Math.abs(element.scrollTop - target) <= 2;
    const rendered = !!row && getComputedStyle(row).visibility !== 'hidden';
    stableFrames = positioned && rendered ? stableFrames + 1 : 0;
    if (stableFrames >= 2) {
      onReady();
      return;
    }
    frame = requestAnimationFrame(check);
  };
  frame = requestAnimationFrame(check);
  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
  };
}
