// @vitest-environment happy-dom
import { computePosition, type Platform, type Rect } from '@floating-ui/dom';
import { tooltipPositionOptions } from '@renderer/utils/tooltipPosition';
import { describe, expect, it } from 'vitest';

describe('tooltip viewport positioning', () => {
  async function position(viewport: Rect, reference: Rect, naturalWidth = 200, naturalHeight = 48) {
    const trigger = document.createElement('button');
    const tooltip = document.createElement('div');
    const dimensions = () => ({
      width: Math.min(naturalWidth, parseFloat(tooltip.style.maxWidth) || naturalWidth),
      height: Math.min(naturalHeight, parseFloat(tooltip.style.maxHeight) || naturalHeight)
    });
    // Deterministic geometry, with the real Floating UI middleware and resize loop.
    const platform: Platform = {
      getElementRects: () => ({ reference, floating: { x: 0, y: 0, ...dimensions() } }),
      getClippingRect: () => viewport,
      getDimensions: dimensions,
      getOffsetParent: () => null,
      convertOffsetParentRelativeRectToViewportRelativeRect: ({ rect }) => rect,
      isElement: () => true,
      getDocumentElement: () => document.documentElement,
      getScale: () => ({ x: 1, y: 1 }),
      isRTL: () => false
    };
    const result = await computePosition(trigger, tooltip, {
      ...tooltipPositionOptions(),
      platform
    });
    return { ...result, ...dimensions() };
  }
  const viewport = { x: 0, y: 0, width: 1000, height: 800 };
  it('flips below a top-edge trigger and keeps the left margin', async () => {
    const result = await position(viewport, { x: 3, y: 4, width: 24, height: 24 });
    expect(result.placement).toBe('bottom');
    expect(result.x).toBeGreaterThanOrEqual(8);
    expect(result.y).toBeGreaterThanOrEqual(36);
  });
  it('keeps a right-edge tooltip inside the window and clear of its trigger', async () => {
    const result = await position(viewport, { x: 970, y: 760, width: 24, height: 24 });
    expect(result.x + result.width).toBeLessThanOrEqual(992);
    expect(result.y + result.height).toBeLessThanOrEqual(752);
  });
  it('constrains long content to a small Mini viewport without negative dimensions', async () => {
    const result = await position(
      { x: 0, y: 0, width: 320, height: 180 },
      { x: 260, y: 100, width: 24, height: 24 },
      600,
      450
    );
    expect(result.x).toBeGreaterThanOrEqual(8);
    expect(result.y).toBeGreaterThanOrEqual(8);
    expect(result.x + result.width).toBeLessThanOrEqual(312);
    expect(result.y + result.height).toBeLessThanOrEqual(172);
    expect(result.width).toBeGreaterThan(0);
    expect(result.height).toBeGreaterThan(0);
  });
});
