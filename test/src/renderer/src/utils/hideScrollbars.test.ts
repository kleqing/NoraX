import {
  applyHideScrollbarsToDocument,
  HIDE_SCROLLBARS_CLASS
} from '@renderer/utils/hideScrollbars';
import { afterEach, describe, expect, it, vi } from 'vitest';

const createClassList = () => {
  const classes = new Set<string>();
  return {
    toggle: (name: string, force?: boolean) => {
      if (force === undefined) {
        if (classes.has(name)) {
          classes.delete(name);
          return false;
        }
        classes.add(name);
        return true;
      }
      if (force) classes.add(name);
      else classes.delete(name);
      return force;
    },
    contains: (name: string) => classes.has(name)
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('applyHideScrollbarsToDocument', () => {
  it('toggles the hide-scrollbars class on the document root', () => {
    const rootClassList = createClassList();
    const root = { classList: rootClassList };
    vi.stubGlobal('document', { documentElement: root });

    applyHideScrollbarsToDocument(true);
    expect(rootClassList.contains(HIDE_SCROLLBARS_CLASS)).toBe(true);

    applyHideScrollbarsToDocument(false);
    expect(rootClassList.contains(HIDE_SCROLLBARS_CLASS)).toBe(false);
  });
});
