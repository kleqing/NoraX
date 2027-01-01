import App from '@renderer/App';
import { preparePlayerWindow } from '@renderer/utils/playerWindowTransition';
import { createRootRoute } from '@tanstack/react-router';

export const Route = createRootRoute({
  beforeLoad: async ({ location, preload, abortController }) => {
    if (!preload) await preparePlayerWindow(location.pathname, abortController.signal);
  },
  component: () => <App />
});
