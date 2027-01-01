import { useUiPreferences } from '@renderer/hooks/useSettings';
import { useTranslation } from 'react-i18next';

import Checkbox from '../../Checkbox';

const PreferencesSettings = () => {
  const { preferences, setPreference } = useUiPreferences();
  const { t } = useTranslation();

  return (
    <li
      className="main-container preferences-settings-container mb-16"
      id="preferences-settings-container"
    >
      <div className="title-container text-font-color-highlight dark:text-dark-font-color-highlight mt-1 mb-4 flex items-center text-2xl font-medium">
        <span className="material-icons-round-outlined mr-2">tune</span>
        {t('settingsPage.preferences')}
      </div>
      <ul className="marker:bg-background-color-3 dark:marker:bg-background-color-3 list-disc pl-6">
        <li className="checkbox-container mb-5 list-none">
          <fieldset className="w-fit max-w-full min-w-0" aria-describedby="scrolling-titles-help">
            <legend className="font-medium">{t('settingsPage.enableScrollingLabels')}</legend>
            <p id="scrolling-titles-help" className="mt-1 text-sm opacity-70">
              {t('settingsPage.scrollingTitlesHelp', {
                defaultValue: 'Choose where long titles scroll on hover or focus.'
              })}
            </p>
            <div className="mt-4 ml-2 grid grid-cols-4 gap-x-6 gap-y-3 sm:grid-cols-2">
              <div className="col-span-full">
                <Checkbox
                  id="enableScrollingLabels"
                  className="m-0! [&>.checkmark]:shrink-0"
                  isChecked={preferences.enableScrollingLabels}
                  checkedStateUpdateFunction={(state) =>
                    setPreference('enableScrollingLabels', state)
                  }
                  labelContent={t('settingsPage.scrollingPlayer', {
                    defaultValue: 'Player and song information'
                  })}
                />
              </div>
              {(['playlist', 'album', 'genre', 'search'] as const).map((area) => {
                const label = t(area === 'search' ? 'common.search' : `common.${area}_one`, {
                  defaultValue: area
                });
                return (
                  <Checkbox
                    key={area}
                    id={`scrolling-titles-${area}`}
                    className="m-0! [&>.checkmark]:shrink-0"
                    isChecked={Boolean(preferences.scrollingTitleAreas?.[area])}
                    checkedStateUpdateFunction={(state) =>
                      setPreference('scrollingTitleAreas', {
                        ...preferences.scrollingTitleAreas,
                        [area]: state
                      })
                    }
                    labelContent={label.charAt(0).toLocaleUpperCase() + label.slice(1)}
                  />
                );
              })}
            </div>
          </fieldset>
        </li>
        <li className="checkbox-container">
          <div className="secondary-container toggle-song-indexing mb-4">
            <div className="description">{t('settingsPage.songIndexingDescription')}</div>
            <Checkbox
              id="isSongIndexingEnabled"
              isChecked={preferences?.isSongIndexingEnabled}
              checkedStateUpdateFunction={(state) => setPreference('isSongIndexingEnabled', state)}
              labelContent={t('settingsPage.enableSongIndexing')}
            />
          </div>
        </li>

        <li className="checkbox-container">
          <div className="secondary-container toggle-song-indexing mb-4">
            <div className="description">
              {t('settingsPage.showTrackNumberAsSongIndexDescription')}
            </div>
            <Checkbox
              id="showTrackNumberAsSongIndex"
              isChecked={preferences?.showTrackNumberAsSongIndex}
              checkedStateUpdateFunction={(state) =>
                setPreference('showTrackNumberAsSongIndex', state)
              }
              labelContent={t('settingsPage.showTrackNumberAsSongIndex')}
            />
          </div>
        </li>

        <li className="checkbox-container">
          <div className="secondary-container show-artists-artwork-near-song-controls mb-4">
            <div className="description">
              {t('settingsPage.showArtistArtworkNearSongControlsDescription')}
            </div>
            <Checkbox
              id="showArtistArtworkNearSongControls"
              isChecked={preferences?.showArtistArtworkNearSongControls}
              checkedStateUpdateFunction={(state) =>
                setPreference('showArtistArtworkNearSongControls', state)
              }
              labelContent={t('settingsPage.showArtistArtworkNearSongControls')}
            />
          </div>
        </li>

        <li className="checkbox-container">
          <div className="secondary-container disable-background-artworks mb-4">
            <div className="description">
              {t('settingsPage.disableBackgroundArtworksDescription')}
            </div>
            <Checkbox
              id="disableBackgroundArtwork"
              isChecked={preferences?.disableBackgroundArtworks}
              checkedStateUpdateFunction={(state) =>
                setPreference('disableBackgroundArtworks', state)
              }
              labelContent={t('settingsPage.disableBackgroundArtworks')}
            />
          </div>
        </li>

        <li className="checkbox-container">
          <div className="secondary-container enable-artwork-from-song-covers mb-4">
            <div className="description">{t('settingsPage.playlistArtworksDescription')}</div>
            <Checkbox
              id="enableArtworkFromSongCovers"
              className="mb-2"
              isChecked={preferences?.enableArtworkFromSongCovers}
              checkedStateUpdateFunction={(state) =>
                setPreference('enableArtworkFromSongCovers', state)
              }
              labelContent={t('settingsPage.enablePlaylistArtworks')}
            />
            <Checkbox
              id="shuffleArtworkFromSongCovers"
              isDisabled={!preferences?.enableArtworkFromSongCovers}
              isChecked={preferences?.shuffleArtworkFromSongCovers}
              checkedStateUpdateFunction={(state) =>
                setPreference('shuffleArtworkFromSongCovers', state)
              }
              labelContent={t('settingsPage.shuffleArtworkFromSongCovers')}
            />
          </div>
        </li>
      </ul>
    </li>
  );
};

export default PreferencesSettings;
