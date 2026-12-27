import { getCachedUiPreferences } from '../hooks/useSettings';
import { store } from '../store/store';

/**
 * Decides whether image load/crossfade animations are allowed right now. Respects the in-app
 * reduced-motion preference, battery power animation setting and the OS `prefers-reduced-motion`
 * media query.
 */
export const canAnimateImageLoad = () => {
  if (typeof window === 'undefined') return false;

  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;

  const preferences = getCachedUiPreferences();
  if (preferences.isReducedMotion) return false;
  if (store.state.isOnBatteryPower && preferences.removeAnimationsOnBatteryPower) return false;

  return true;
};
