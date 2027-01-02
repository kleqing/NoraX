import { normalizeAudioFadeSettings } from '@common/audioFades';
import {
  DEFAULT_FILTERING_STATES,
  DEFAULT_LYRICS_EDITOR_SETTINGS,
  DEFAULT_SORTING_STATES,
  DEFAULT_UI_PREFERENCES
} from '@common/userSettingsDefaults';

import { db } from '../db';
import { userSettings } from '../schema';

export const getUserSettings = async () => {
  const settings = await db.query.userSettings.findFirst();

  if (!settings) throw new Error('User settings not found');

  return {
    ...settings,
    uiPreferences: {
      ...DEFAULT_UI_PREFERENCES,
      ...(settings.uiPreferences ?? {}),
      ...normalizeAudioFadeSettings(settings.uiPreferences)
    },
    sortingStates: {
      ...DEFAULT_SORTING_STATES,
      ...(settings.sortingStates ?? {})
    },
    filteringStates: {
      ...DEFAULT_FILTERING_STATES,
      ...(settings.filteringStates ?? {})
    },
    lyricsEditorSettings: {
      ...DEFAULT_LYRICS_EDITOR_SETTINGS,
      ...(settings.lyricsEditorSettings ?? {})
    }
  };
};

const settingsSaveQueues = new WeakMap<object, Promise<void>>();

/** Serialize read/merge/write per connection so fast, independent controls keep sibling JSON keys. */
export const saveUserSettings = (
  settings: UserSettingsUpdate,
  trx: DB | DBTransaction = db
): Promise<void> => {
  const previous = settingsSaveQueues.get(trx) ?? Promise.resolve();
  const operation = previous.then(() => persistUserSettings(settings, trx));
  settingsSaveQueues.set(
    trx,
    operation.then(
      () => undefined,
      () => undefined
    )
  );
  return operation;
};

const persistUserSettings = async (settings: UserSettingsUpdate, trx: DB | DBTransaction = db) => {
  const { uiPreferences, sortingStates, filteringStates, lyricsEditorSettings, ...scalarSettings } =
    settings;
  const updatePayload: Partial<typeof userSettings.$inferInsert> = {
    ...scalarSettings,
    updatedAt: new Date()
  };

  if (uiPreferences || sortingStates || filteringStates || lyricsEditorSettings) {
    const current = await trx.query.userSettings.findFirst({
      columns: {
        uiPreferences: true,
        sortingStates: true,
        filteringStates: true,
        lyricsEditorSettings: true
      }
    });

    if (uiPreferences) {
      const mergedPreferences = {
        ...DEFAULT_UI_PREFERENCES,
        ...(current?.uiPreferences ?? {}),
        ...uiPreferences
      };
      updatePayload.uiPreferences = {
        ...mergedPreferences,
        ...normalizeAudioFadeSettings(mergedPreferences)
      };
    }

    if (sortingStates) {
      const mergedPerItem =
        current?.sortingStates?.perItem || sortingStates.perItem
          ? {
              ...(current?.sortingStates?.perItem ?? {}),
              ...(sortingStates.perItem ?? {})
            }
          : undefined;

      updatePayload.sortingStates = {
        ...DEFAULT_SORTING_STATES,
        ...(current?.sortingStates ?? {}),
        ...sortingStates,
        ...(mergedPerItem ? { perItem: mergedPerItem } : {})
      };
    }

    if (filteringStates) {
      const mergedPerItem =
        current?.filteringStates?.perItem || filteringStates.perItem
          ? {
              ...(current?.filteringStates?.perItem ?? {}),
              ...(filteringStates.perItem ?? {})
            }
          : undefined;

      updatePayload.filteringStates = {
        ...DEFAULT_FILTERING_STATES,
        ...(current?.filteringStates ?? {}),
        ...filteringStates,
        ...(mergedPerItem ? { perItem: mergedPerItem } : {})
      };
    }

    if (lyricsEditorSettings) {
      updatePayload.lyricsEditorSettings = {
        ...DEFAULT_LYRICS_EDITOR_SETTINGS,
        ...(current?.lyricsEditorSettings ?? {}),
        ...lyricsEditorSettings
      };
    }
  }

  await trx.update(userSettings).set(updatePayload);
};
