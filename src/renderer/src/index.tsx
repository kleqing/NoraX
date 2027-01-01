import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, RouterProvider, createHashHistory, createRouter } from '@tanstack/react-router';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { TooltipProvider } from './components/Tooltip';
import i18n from './i18n';
import { configureQueryCache } from './queries/cachePolicy';
import { settingsQuery } from './queries/settings';
import { userPreferencesQuery } from './queries/userPreferences';
// Import the generated route tree
import { routeTree } from './routeTree.gen';
import { applyAppThemeToDocument, warmUpThemeTransition } from './utils/appTheme';
import { applyHideScrollbarsToDocument } from './utils/hideScrollbars';
import { revealPlayerWindow } from './utils/playerWindowTransition';
import { trackScrollNavigation } from './utils/scrollNavigation';

type RendererRuntime = { root: Root; generation: number; dispose?: () => void };
const container = document.getElementById('root') as HTMLElement & {
  __noraxRenderer?: RendererRuntime;
};
const previousRuntime = container.__noraxRenderer;
previousRuntime?.dispose?.();
const runtime = (container.__noraxRenderer ??= { root: createRoot(container), generation: 0 });
const root = runtime.root;
const generation = ++runtime.generation;

const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((mod) => ({
        default: mod.ReactQueryDevtools
      }))
    )
  : null;

// Create a new router instance
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false, // default: true
      staleTime: 0,
      gcTime: 5 * 60_000
    }
  }
});
configureQueryCache(queryClient);

const history = createHashHistory();
const stopTrackingScroll = trackScrollNavigation(history, Boolean(previousRuntime));
// Page scrollers own their history snapshots, including browser Back/Forward.
window.history.scrollRestoration = 'manual';
// Create a new router instance
export const router = createRouter({
  routeTree,
  history,
  notFoundMode: 'root',
  // Scroll offsets are managed by the virtualized pages themselves (via `scrollTopOffset`).
  // The router's generic scroll restoration can copy a stale inner-scroller position onto a new
  // or reloaded route (e.g. clicking the active sidebar item twice), making the list jump.
  scrollRestoration: false,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadDelay: 100,
  defaultPreloadStaleTime: 0,
  defaultViewTransition: false,
  defaultPendingMs: 1000, // Show pending component if loader exceeds 1 second
  defaultPendingMinMs: 500, // Ensure pending component is shown for at least 500ms
  // hydrate: (dehydrated) => {
  //   hydrate(queryClient, dehydrated.queryClientState);
  // },
  // dehydrate: () => {
  //   return { dehydratedState: dehydrate(queryClient) };
  // },
  defaultPendingComponent: () => {
    return (
      <div className="flex h-screen flex-col items-center justify-center">
        <span className="border-primary-button-background-color h-8 w-8 animate-spin rounded-full border-2 border-t-transparent"></span>
      </div>
    );
  },
  defaultNotFoundComponent: () => {
    return (
      <div className="flex h-screen flex-col items-center justify-center">
        <h1 className="text-3xl font-semibold">404 Not Found</h1>
        <Link
          to="/main-player/home"
          className="btn btn-primary bg-primary-button-background-color mt-4 rounded-md px-4 py-2"
        >
          Home
        </Link>
      </div>
    );
  }
});

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const stopRenderedSubscription = router.subscribe('onRendered', () => {
  void revealPlayerWindow();
});
const subscribeTooltipNavigation = (close: () => void) =>
  router.subscribe('onBeforeNavigate', close);

runtime.dispose = () => {
  stopRenderedSubscription();
  stopTrackingScroll();
  history.destroy();
};

async function bootstrap() {
  try {
    const [settingsResult] = await Promise.allSettled([
      queryClient.query({
        ...settingsQuery.all,
        staleTime: Infinity
      }),
      queryClient.query({
        ...userPreferencesQuery.keyboardShortcuts,
        staleTime: Infinity
      })
    ]);

    if (runtime.generation !== generation) return;
    if (settingsResult.status === 'fulfilled' && settingsResult.value) {
      applyAppThemeToDocument(settingsResult.value.isDarkMode, { animate: false });
      applyHideScrollbarsToDocument(Boolean(settingsResult.value.uiPreferences?.hideScrollbars));
      if (settingsResult.value.language) {
        await i18n.changeLanguage(settingsResult.value.language);
      }
    }
  } catch (error) {
    console.error('Failed during renderer bootstrap preloading:', error);
  } finally {
    if (runtime.generation === generation) {
      root.render(
        <StrictMode>
          <QueryClientProvider client={queryClient}>
            <TooltipProvider key={generation} subscribeToNavigation={subscribeTooltipNavigation}>
              <RouterProvider router={router} />
            </TooltipProvider>
            {ReactQueryDevtools && (
              <Suspense fallback={null}>
                <ReactQueryDevtools />
              </Suspense>
            )}
          </QueryClientProvider>
        </StrictMode>
      );
      warmUpThemeTransition();
    }
  }
}

bootstrap().catch((error) => {
  console.error('Fatal error during renderer bootstrap:', error);
});

// The runtime above replaces the router subscriptions and reuses the same root.
if (import.meta.hot) import.meta.hot.accept();
