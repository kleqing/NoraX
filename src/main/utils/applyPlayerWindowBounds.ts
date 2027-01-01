import type { BrowserWindow, Rectangle } from 'electron';

type PlayerWindowLayout = {
  bounds: Rectangle;
  minimum: [number, number];
  maximum: [number, number];
  aspectRatio: number;
};

// Resize and move in one native operation. In particular, do not expand the
// main player at the mini player's coordinates and move it afterward.
export function applyPlayerWindowBounds(
  window: Pick<
    BrowserWindow,
    | 'setAspectRatio'
    | 'setMinimumSize'
    | 'setMaximumSize'
    | 'getBounds'
    | 'getContentBounds'
    | 'setContentBounds'
  >,
  { bounds, minimum, maximum, aspectRatio }: PlayerWindowLayout
) {
  window.setAspectRatio(0);
  // Remove the previous mode's constraints before applying the new bounds.
  window.setMinimumSize(0, 0);
  window.setMaximumSize(...maximum);
  const outer = window.getBounds();
  const content = window.getContentBounds();
  // Preserve the measured frame insets. On Windows at fractional DPI, feeding
  // getBounds() straight back into setBounds() can grow a frameless window by
  // a pixel on each round trip. Content bounds avoid that accumulating drift.
  window.setContentBounds({
    x: bounds.x + content.x - outer.x,
    y: bounds.y + content.y - outer.y,
    width: bounds.width - (outer.width - content.width),
    height: bounds.height - (outer.height - content.height)
  });
  window.setMinimumSize(...minimum);
  window.setAspectRatio(aspectRatio);
}
