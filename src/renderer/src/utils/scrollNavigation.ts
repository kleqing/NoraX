import type { RouterHistory } from '@tanstack/history';

type NavigationState = {
  restoreOnNavigation: boolean;
  entryKey: string;
  entryAliases: Map<string, string>;
};
const runtime = globalThis as typeof globalThis & { __noraxScrollNavigation?: NavigationState };
const navigation = (runtime.__noraxScrollNavigation ??= {
  restoreOnNavigation: false,
  entryKey: 'initial',
  entryAliases: new Map()
});

export function getScrollEntryKey(page: string) {
  return `${page}|${navigation.entryKey}`;
}

export function isScrollRestorationInteraction(event: Event) {
  // Auxiliary mouse buttons navigate history. They do not request a manual
  // scroll and must not cancel restoration of an incoming page.
  if (event.type === 'pointerdown' && (event as PointerEvent).button >= 3) return false;
  if (event.type === 'keydown') {
    const key = event as KeyboardEvent;
    if (key.altKey && (key.key === 'ArrowLeft' || key.key === 'ArrowRight')) return false;
    if (key.metaKey && (key.key === '[' || key.key === ']')) return false;
  }
  return true;
}

export function trackScrollNavigation(history: RouterHistory, restoreCurrentEntry = false) {
  let pathname = history.location.pathname;
  if (restoreCurrentEntry) navigation.restoreOnNavigation = true;
  const initialKey = history.location.state.__TSR_key ?? String(history.location.state.__TSR_index);
  navigation.entryKey = navigation.entryAliases.get(initialKey) ?? initialKey;
  return history.subscribe(({ action, location }) => {
    // Search normalization can replace the same entry after a traversal.
    const nextKey = location.state.__TSR_key ?? String(location.state.__TSR_index);
    if (action.type === 'REPLACE' && location.pathname === pathname) {
      navigation.entryAliases.set(nextKey, navigation.entryKey);
      return;
    }
    navigation.entryKey = navigation.entryAliases.get(nextKey) ?? nextKey;
    navigation.restoreOnNavigation =
      action.type === 'BACK' || action.type === 'FORWARD' || action.type === 'GO';
    pathname = location.pathname;
  });
}

export function shouldRestoreScroll() {
  return navigation.restoreOnNavigation;
}
