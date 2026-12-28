import type { RouterHistory } from '@tanstack/history';

let restoreOnNavigation = false;

export function trackScrollNavigation(history: RouterHistory) {
  let pathname = history.location.pathname;
  return history.subscribe(({ action, location }) => {
    // Search normalization can replace the same entry after a traversal.
    if (action.type === 'REPLACE' && location.pathname === pathname) return;
    restoreOnNavigation =
      action.type === 'BACK' || action.type === 'FORWARD' || action.type === 'GO';
    pathname = location.pathname;
  });
}

export function shouldRestoreScroll() {
  return restoreOnNavigation;
}
