import { applyPlayerWindowBounds } from '@main/utils/applyPlayerWindowBounds';
import type { Rectangle } from 'electron';
import { describe, expect, it } from 'vitest';

// Model geometry constraints and a non-client frame. Track geometry changes,
// rather than merely asserting method order: Main must never expand at Mini's
// coordinates, retain Mini's ratio, or accumulate the frame inset each cycle.
function playerWindow(initial: Rectangle, initialRatio = 0) {
  let bounds = initial;
  let minimum: [number, number] = [270, 200];
  let maximum: [number, number] = [510, 300];
  let ratio = initialRatio;
  const changes: Rectangle[] = [];
  const update = (next: Rectangle) => {
    const width = Math.max(minimum[0], Math.min(maximum[0], next.width));
    const height = Math.max(
      minimum[1],
      Math.min(maximum[1], ratio ? Math.round(width / ratio) : next.height)
    );
    const value = { ...next, width, height };
    if (JSON.stringify(value) !== JSON.stringify(bounds)) changes.push(value);
    bounds = value;
  };
  return {
    getBounds: () => ({ ...bounds }),
    getContentBounds: () => ({ ...bounds, height: bounds.height - 1 }),
    setContentBounds: (value: Rectangle) => update({ ...value, height: value.height + 1 }),
    setAspectRatio: (value: number) => {
      ratio = value;
    },
    setMinimumSize: (width: number, height: number) => {
      minimum = [width, height];
      update(bounds);
    },
    setMaximumSize: (width: number, height: number) => {
      maximum = [width, height];
      update(bounds);
    },
    changes,
    constraints: () => ({ minimum, maximum, ratio })
  };
}

describe('player mode geometry', () => {
  it('restores Main directly at its saved position, without an intermediate expanded Mini', () => {
    const window = playerWindow({ x: 950, y: 600, width: 340, height: 201 }, 1.7);
    const target = { x: 200, y: 100, width: 1400, height: 869 };
    applyPlayerWindowBounds(window, {
      bounds: target,
      minimum: [700, 500],
      maximum: [10000, 5000],
      aspectRatio: 0
    });
    expect(window.changes).toEqual([target]);
    expect(window.getBounds()).toEqual(target);
    expect(window.constraints()).toEqual({ minimum: [700, 500], maximum: [10000, 5000], ratio: 0 });
  });

  it('keeps the same outer geometry over repeated Mini/Main round trips', () => {
    const mini = { x: 950, y: 600, width: 340, height: 201 };
    const main = { x: 200, y: 100, width: 1400, height: 869 };
    const window = playerWindow(mini, 1.7);
    for (let i = 0; i < 5; i++) {
      applyPlayerWindowBounds(window, {
        bounds: main,
        minimum: [700, 500],
        maximum: [10000, 5000],
        aspectRatio: 0
      });
      expect(window.getBounds()).toEqual(main);
      applyPlayerWindowBounds(window, {
        bounds: mini,
        minimum: [270, 200],
        maximum: [510, 300],
        aspectRatio: 1.7
      });
      expect(window.getBounds()).toEqual(mini);
    }
    expect(window.constraints().ratio).toBe(1.7);
  });
});
