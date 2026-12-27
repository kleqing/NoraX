export type GenreCardTextTone = 'light' | 'dark' | 'theme';

export interface GenreCardColors {
  backgroundColor?: string;
  textTone: GenreCardTextTone;
}

const toLinearChannel = (channel: number): number => {
  if (channel <= 0.03928) return channel / 12.92;
  return ((channel + 0.055) / 1.055) ** 2.4;
};

const getRelativeLuminanceFromHsl = (h: number, s: number, l: number): number => {
  const saturation = Math.max(0, Math.min(1, s));
  const lightness = Math.max(0, Math.min(1, l));
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const hueSegment = (((h % 360) + 360) % 360) / 60;
  const x = chroma * (1 - Math.abs((hueSegment % 2) - 1));
  const m = lightness - chroma / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hueSegment < 1) {
    r = chroma;
    g = x;
  } else if (hueSegment < 2) {
    r = x;
    g = chroma;
  } else if (hueSegment < 3) {
    g = chroma;
    b = x;
  } else if (hueSegment < 4) {
    g = x;
    b = chroma;
  } else if (hueSegment < 5) {
    r = x;
    b = chroma;
  } else {
    r = chroma;
    b = x;
  }

  return (
    0.2126 * toLinearChannel(r + m) +
    0.7152 * toLinearChannel(g + m) +
    0.0722 * toLinearChannel(b + m)
  );
};

/**
 * Picks the readable text tone for a genre card from its actual background color instead of
 * assuming the cover palette is always dark. Falls back to theme tokens when no palette exists.
 */
export const getGenreCardColors = (
  paletteData?: { DarkVibrant?: { hsl?: [number, number, number] } } | null
): GenreCardColors => {
  const hsl = paletteData?.DarkVibrant?.hsl;
  if (
    !Array.isArray(hsl) ||
    hsl.length < 3 ||
    !hsl.every((value) => typeof value === 'number' && Number.isFinite(value))
  ) {
    return { textTone: 'theme' };
  }

  const [h, s, l] = hsl;
  const backgroundColor = `hsl(${h * 360} ${s * 100}% ${l * 100}%)`;
  const luminance = getRelativeLuminanceFromHsl(h * 360, s, l);
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithBlack = (luminance + 0.05) / 0.05;

  return {
    backgroundColor,
    textTone: contrastWithBlack >= contrastWithWhite ? 'dark' : 'light'
  };
};
