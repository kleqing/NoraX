import { createMutationKeys, createQueryKeys } from '@lukemorales/query-key-factory';

export async function fetchStorageMetrics(forceRefresh = false) {
  const metrics = await window.api.storageData.getStorageUsage(forceRefresh);
  if (!metrics) throw new Error('Storage metrics could not be generated');
  return metrics;
}

export const settingsQuery = createQueryKeys('settings', {
  all: {
    queryKey: null,
    queryFn: async () => window.api.settings.getUserSettings()
  },
  storageMetrics: {
    queryKey: null,
    queryFn: () => fetchStorageMetrics()
  },
  listenBrainzSessionStatus: {
    queryKey: null,
    queryFn: async () => window.api.listenBrainz.getSessionStatus()
  },
  unparsableSongs: {
    queryKey: null,
    queryFn: async () => window.api.audioLibraryControls.getUnparsableSongs()
  }
});

export const settingsMutation = createMutationKeys('settings', {
  changeAppTheme: null,
  toggleMiniPlayerAlwaysOnTop: null
});
