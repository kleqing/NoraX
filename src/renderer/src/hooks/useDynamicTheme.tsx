import { useSelector } from '@tanstack/react-store';
import { useCallback, useEffect } from 'react';

import { dispatch, store } from '../store/store';
import { warmUpThemeTransition } from '../utils/appTheme';
import { applyAppThemeState, syncAppThemeFromCache } from '../utils/appThemeController';
import { applyHideScrollbarsToDocument } from '../utils/hideScrollbars';
import { getCachedUiPreferences, useUiPreferences } from './useSettings';

const manageBrightness = (
  values: [number, number, number],
  range?: { min?: number; max?: number }
): [number, number, number] => {
  const max = range?.max || 1;
  const min = range?.min || 0.9;

  const [h, s, l] = values;

  const updatedL = l >= min ? (l <= max ? l : max) : min;
  return [h, s, updatedL];
};

const manageSaturation = (
  values: [number, number, number],
  range?: { min?: number; max?: number }
): [number, number, number] => {
  const max = range?.max || 1;
  const min = range?.min || 0.9;

  const [h, s, l] = values;

  const updatedS = s >= min ? (s <= max ? s : max) : min;
  return [h, updatedS, l];
};

const resetStyles = () => {
  const root = document.getElementById('root');

  if (root) {
    root.style.removeProperty('--side-bar-background');
    root.style.removeProperty('--background-color-2');
    root.style.removeProperty('--dark-background-color-2');
    root.style.removeProperty('--background-color-3');
    root.style.removeProperty('--dark-background-color-3');
    root.style.removeProperty('--text-color-highlight');
    root.style.removeProperty('--dark-text-color-highlight');
    root.style.removeProperty('--seekbar-background-color');
    root.style.removeProperty('--dark-seekbar-background-color');
    root.style.removeProperty('--scrollbar-thumb-background-color');
    root.style.removeProperty('--dark-scrollbar-thumb-background-color');
    root.style.removeProperty('--seekbar-track-background-color');
    root.style.removeProperty('--dark-seekbar-track-background-color');
    root.style.removeProperty('--text-color-highlight-2');
    root.style.removeProperty('--dark-text-color-highlight-2');
    root.style.removeProperty('--slider-opacity');
    root.style.removeProperty('--dark-slider-opacity');
    root.style.removeProperty('--context-menu-list-hover');
    root.style.removeProperty('--dark-context-menu-list-hover');
  }
};

export interface UseDynamicThemeReturn {
  setDynamicThemesFromSongPalette: (palette?: NodeVibrantPalette) => () => void;
  updateBodyBackgroundImage: (isVisible: boolean, src?: string) => void;
}

/**
 * Hook for managing dynamic themes, background images, and dark mode.
 *
 * Provides functions to apply color palettes from song artwork and manage background images.
 * Automatically applies themes when enabled and when song palette data is available. Also keeps the
 * document theme class and color-scheme in sync with main process theme events.
 *
 * @example
 *   ```tsx
 *   function ThemeManager() {
 *     const { setDynamicThemesFromSongPalette } = useDynamicTheme();
 *
 *     const applyTheme = (palette) => {
 *       const resetStyles = setDynamicThemesFromSongPalette(palette);
 *       // Later: resetStyles() to remove custom theme
 *     };
 *   }
 *   ```;
 *
 * @returns Theme management functions
 */
export function useDynamicTheme(): UseDynamicThemeReturn {
  const setDynamicThemesFromSongPalette = useCallback((palette?: NodeVibrantPalette) => {
    const generateColor = (values: [number, number, number]) => {
      const [lh, ls, ll] = values;
      const color = `${lh * 360} ${ls * 100}% ${ll * 100}%`;
      return color;
    };

    const root = document.getElementById('root');
    if (root) {
      if (palette) {
        if (
          palette?.LightVibrant &&
          palette?.DarkVibrant &&
          palette?.LightMuted &&
          palette?.DarkMuted &&
          palette?.Vibrant &&
          palette?.Muted
        ) {
          const highLightVibrant = generateColor(manageBrightness(palette.LightVibrant.hsl));
          const mediumLightVibrant = generateColor(
            manageBrightness(palette.LightVibrant.hsl, { min: 0.75 })
          );
          const darkLightVibrant = generateColor(
            manageSaturation(
              manageBrightness(palette.LightVibrant.hsl, {
                max: 0.2,
                min: 0.2
              }),
              { max: 0.05, min: 0.05 }
            )
          );
          const highVibrant = generateColor(manageBrightness(palette.Vibrant.hsl, { min: 0.7 }));

          const lightVibrant = generateColor(palette.LightVibrant.hsl);
          const darkVibrant = generateColor(palette.DarkVibrant.hsl);
          // const lightMuted = generateColor(palette.LightMuted.hsl);
          // const darkMuted = generateColor(palette.DarkMuted.hsl);
          // const vibrant = generateColor(palette.Vibrant.hsl);
          // const muted = generateColor(palette.Muted.hsl);

          root.style.setProperty('--side-bar-background', highLightVibrant, 'important');
          root.style.setProperty('--background-color-2', highLightVibrant, 'important');

          root.style.setProperty('--context-menu-list-hover', highLightVibrant, 'important');
          root.style.setProperty('--dark-context-menu-list-hover', highLightVibrant, 'important');

          root.style.setProperty('--dark-background-color-2', darkLightVibrant, 'important');

          root.style.setProperty('--background-color-3', highVibrant, 'important');
          root.style.setProperty('--dark-background-color-3', lightVibrant, 'important');

          root.style.setProperty('--text-color-highlight', darkVibrant, 'important');
          root.style.setProperty('--dark-text-color-highlight', lightVibrant, 'important');

          root.style.setProperty('--seekbar-background-color', darkVibrant, 'important');
          root.style.setProperty('--dark-seekbar-background-color', lightVibrant, 'important');

          root.style.setProperty(
            '--scrollbar-thumb-background-color',
            mediumLightVibrant,
            'important'
          );
          root.style.setProperty(
            '--dark-scrollbar-thumb-background-color',
            mediumLightVibrant,
            'important'
          );

          root.style.setProperty('--seekbar-track-background-color', darkVibrant, 'important');
          root.style.setProperty(
            '--dark-seekbar-track-background-color',
            darkLightVibrant,
            'important'
          );

          root.style.setProperty('--slider-opacity', '0.25', 'important');
          root.style.setProperty('--dark-slider-opacity', '1', 'important');

          root.style.setProperty('--text-color-highlight-2', darkVibrant, 'important');
          root.style.setProperty('--dark-text-color-highlight-2', lightVibrant, 'important');
        }
      } else {
        resetStyles();
      }
    }
    return resetStyles;
  }, []);

  const updateBodyBackgroundImage = useCallback((isVisible: boolean, src?: string) => {
    let image: string | undefined;
    const { disableBackgroundArtworks } = getCachedUiPreferences();

    if (!disableBackgroundArtworks && isVisible && src) image = src;

    return dispatch({
      type: 'UPDATE_BODY_BACKGROUND_IMAGE',
      data: image
    });
  }, []);

  // Monitor preference and song data changes to apply/remove dynamic themes
  const { preferences } = useUiPreferences();
  const isImageBasedDynamicThemesEnabled = preferences.enableImageBasedDynamicThemes;
  const hideScrollbars = Boolean(preferences.hideScrollbars);
  const isOnBatteryPower = useSelector(store, (state) => state.isOnBatteryPower);
  const shouldReduceMotion =
    preferences.isReducedMotion || (isOnBatteryPower && preferences.removeAnimationsOnBatteryPower);

  const currentSongPaletteData = useSelector(store, (state) => state.currentSongData.paletteData);

  useEffect(() => {
    applyHideScrollbarsToDocument(hideScrollbars);
  }, [hideScrollbars]);

  // If reduced motion was enabled at startup, warm up the View Transition once
  // the user turns it off so the next theme swap is still smooth the first time.
  useEffect(() => {
    if (!shouldReduceMotion) warmUpThemeTransition();
  }, [shouldReduceMotion]);

  useEffect(() => {
    // Reset styles first
    setDynamicThemesFromSongPalette(undefined);

    // Apply dynamic theme if enabled and palette data is available
    const isDynamicThemesEnabled = isImageBasedDynamicThemesEnabled && currentSongPaletteData;

    const resetStyles = setDynamicThemesFromSongPalette(
      isDynamicThemesEnabled ? currentSongPaletteData : undefined
    );

    // Cleanup on unmount or when dependencies change
    return () => {
      resetStyles();
    };
  }, [isImageBasedDynamicThemesEnabled, setDynamicThemesFromSongPalette, currentSongPaletteData]);

  // Keep renderer theme state in sync with main process events (including OS
  // system-theme changes) without subscribing the whole App to settingsQuery.
  useEffect(() => {
    syncAppThemeFromCache();

    const handleSystemThemeChange = (
      _event: unknown,
      isDarkMode: boolean,
      useSystemTheme: boolean
    ) => {
      applyAppThemeState({ isDarkMode, useSystemTheme });
    };

    window.api.theme.listenForSystemThemeChanges(handleSystemThemeChange);

    return () => {
      window.api.theme.stoplisteningForSystemThemeChanges(handleSystemThemeChange);
    };
  }, []);

  return {
    setDynamicThemesFromSongPalette,
    updateBodyBackgroundImage
  };
}
