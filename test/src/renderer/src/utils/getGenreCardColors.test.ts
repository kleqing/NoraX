import { getGenreCardColors } from '@renderer/utils/getGenreCardColors';
import { describe, expect, it } from 'vitest';

describe('getGenreCardColors', () => {
  it('uses dark text on a light palette background so white text is avoided', () => {
    const result = getGenreCardColors({
      DarkVibrant: { hsl: [0.15, 0.9, 0.8] }
    });

    expect(result.backgroundColor).toBe('hsl(54 90% 80%)');
    expect(result.textTone).toBe('dark');
  });

  it('uses light text on a dark palette background', () => {
    const result = getGenreCardColors({
      DarkVibrant: { hsl: [0.6, 0.7, 0.2] }
    });

    expect(result.backgroundColor).toBe('hsl(216 70% 20%)');
    expect(result.textTone).toBe('light');
  });

  it('falls back to theme-aware text when no valid palette is available', () => {
    expect(getGenreCardColors(null)).toEqual({ textTone: 'theme' });
    expect(getGenreCardColors({})).toEqual({ textTone: 'theme' });
    expect(getGenreCardColors({ DarkVibrant: { hsl: [Number.NaN, 0.5, 0.5] } })).toEqual({
      textTone: 'theme'
    });
  });
});
