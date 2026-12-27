export const THEME_SWITCHING_CLASS = 'theme-switching';
export const THEME_WARMUP_CLASS = 'theme-warmup';

let themeSwitchToken = 0;
let hasStartedThemeTransitionWarmup = false;
let isThemeTransitionWarmupScheduled = false;

const applyThemeClasses = (isDarkMode: boolean): void => {
  const root = document.documentElement;
  const { body } = document;

  root.classList.toggle('dark', isDarkMode);
  root.classList.toggle('light', !isDarkMode);
  root.style.colorScheme = isDarkMode ? 'dark' : 'light';

  body.classList.toggle('dark', isDarkMode);
  body.classList.toggle('light', !isDarkMode);
};

const shouldReduceThemeMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return prefersReducedMotion || Boolean(document.querySelector('.reduced-motion'));
};

export const resolveAppTheme = (
  theme: AppTheme | undefined,
  currentTheme: AppThemeData,
  systemPrefersDark: boolean
): AppThemeData => {
  if (theme === 'light') return { isDarkMode: false, useSystemTheme: false };
  if (theme === 'dark') return { isDarkMode: true, useSystemTheme: false };
  if (theme === 'system') return { isDarkMode: systemPrefersDark, useSystemTheme: true };

  return { isDarkMode: !currentTheme.isDarkMode, useSystemTheme: false };
};

export const applyAppThemeToDocument = (
  isDarkMode: boolean,
  options: { animate?: boolean } = {}
): void => {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const shouldAnimate =
    options.animate !== false &&
    typeof document.startViewTransition === 'function' &&
    !shouldReduceThemeMotion();

  if (!shouldAnimate) {
    themeSwitchToken += 1;
    root.classList.remove(THEME_SWITCHING_CLASS);
    applyThemeClasses(isDarkMode);
    return;
  }

  const token = ++themeSwitchToken;
  hasStartedThemeTransitionWarmup = true;

  // Keep per-element transitions off while the View Transition captures both
  // states. The browser cross-fades two static snapshots on the compositor
  // instead of repainting every blurred/backdrop-filtered element each frame.
  root.classList.add(THEME_SWITCHING_CLASS);

  const transition = document.startViewTransition(() => {
    applyThemeClasses(isDarkMode);
  });

  const cleanup = () => {
    if (token !== themeSwitchToken) return;
    root.classList.remove(THEME_SWITCHING_CLASS);
  };

  transition.finished.then(cleanup).catch(cleanup);
};

/**
 * Warms up Chromium's first View Transition snapshot/layer setup while the app is idle so the
 * user's first light/dark switch does not absorb that cost.
 */
export const warmUpThemeTransition = (): void => {
  if (
    hasStartedThemeTransitionWarmup ||
    isThemeTransitionWarmupScheduled ||
    typeof document === 'undefined' ||
    typeof document.startViewTransition !== 'function' ||
    shouldReduceThemeMotion()
  ) {
    return;
  }

  isThemeTransitionWarmupScheduled = true;
  const scheduledToken = themeSwitchToken;

  const runWarmup = () => {
    isThemeTransitionWarmupScheduled = false;

    if (
      hasStartedThemeTransitionWarmup ||
      themeSwitchToken !== scheduledToken ||
      typeof document === 'undefined' ||
      typeof document.startViewTransition !== 'function' ||
      shouldReduceThemeMotion()
    ) {
      return;
    }

    hasStartedThemeTransitionWarmup = true;

    const root = document.documentElement;
    const token = ++themeSwitchToken;

    root.classList.add(THEME_SWITCHING_CLASS, THEME_WARMUP_CLASS);

    const transition = document.startViewTransition(() => undefined);

    const cleanup = () => {
      root.classList.remove(THEME_WARMUP_CLASS);
      if (token !== themeSwitchToken) return;
      root.classList.remove(THEME_SWITCHING_CLASS);
    };

    transition.finished.then(cleanup).catch(cleanup);
  };

  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(runWarmup, { timeout: 1500 });
  } else {
    setTimeout(runWarmup, 800);
  }
};
