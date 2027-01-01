import { settingsQuery } from '@renderer/queries/settings';
import { store } from '@renderer/store/store';
import { tooltipProps } from '@renderer/utils/tooltip';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useSelector } from '@tanstack/react-store';
import { lazy, useContext, useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import appLicense from '../../../../../../LICENSE.txt?raw';
import openSourceLicenses from '../../../../../../open_source_licenses.txt?raw';
import { appPreferences, version, homepage, bugs } from '../../../../../../package.json';
import GithubLightIcon from '../../../assets/images/svg/github-white.svg';
import GithubDarkIcon from '../../../assets/images/svg/github.svg';
import AppIcon from '../../../assets/images/webp/logo_light_mode.webp';
import { AppUpdateContext } from '../../../contexts/AppUpdateContext';
import calculateElapsedTime from '../../../utils/calculateElapsedTime';
import Button from '../../Button';
import Hyperlink from '../../Hyperlink';
import Img from '../../Img';
import AppStats from './AppStats';

const ReleaseNotesPrompt = lazy(() => import('../../ReleaseNotesPrompt/ReleaseNotesPrompt'));
const ResetAppConfirmationPrompt = lazy(() => import('../ResetAppConfirmationPrompt'));
const SensitiveActionConfirmPrompt = lazy(() => import('../../SensitiveActionConfirmPrompt'));
const AppShortcutsPrompt = lazy(() => import('../AppShortcutsPrompt'));
const ClearLocalStoragePrompt = lazy(() => import('../ClearLocalStoragePrompt'));
const OpenLinkConfirmPrompt = lazy(() => import('../../OpenLinkConfirmPrompt'));

const AboutSettings = () => {
  const {
    data: { isDarkMode }
  } = useSuspenseQuery({
    ...settingsQuery.all,
    select: (data) => ({ isDarkMode: data.isDarkMode })
  });
  const appUpdateInfo = useSelector(store, (state) => state.appUpdateInfo);
  const { changePromptMenuData, addNewNotifications } = useContext(AppUpdateContext);
  const { t } = useTranslation();

  const buildTime =
    typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : new Date().toISOString();

  const elapsed = useMemo(() => calculateElapsedTime(buildTime), [buildTime]);

  return (
    <li className="main-container about-container" id="about-settings-container">
      <div className="title-container text-font-color-highlight dark:text-dark-font-color-highlight mt-1 mb-4 flex items-center text-2xl font-medium">
        <span className="material-icons-round-outlined mr-2">info</span>
        About
      </div>
      <div className="pl-2">
        <div className="mb-2 flex items-center justify-between p-2 text-lg">
          <div className="flex items-center">
            <Img src={AppIcon} className="aspect-square max-h-12 rounded-md shadow-md" alt="" />
            <div className="ml-4 flex flex-col">
              <span className="block">NoraX</span>
              <span className="text-sm font-light">
                v{version}{' '}
                {elapsed && (
                  <>
                    &bull;{' '}
                    <span
                      {...tooltipProps(
                        t('settingsPage.builtOn', {
                          val: new Date(buildTime),
                          formatParams: {
                            val: {
                              weekday: 'long',
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            }
                          }
                        })
                      )}
                    >
                      ({elapsed.elapsedString})
                    </span>
                  </>
                )}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-center gap-6">
            <Img
              src={isDarkMode ? GithubLightIcon : GithubDarkIcon}
              className="w-6 cursor-pointer opacity-70! transition-opacity! hover:opacity-100!"
              alt={t('settingsPage.noraGithubRepo')}
              showAltAsTooltipLabel
              onClick={() =>
                changePromptMenuData(
                  true,
                  <OpenLinkConfirmPrompt
                    link={homepage}
                    title={t('settingsPage.noraGithubRepo')}
                  />,
                  'flex flex-col'
                )
              }
              tabIndex={0}
            />
          </div>
        </div>
        <ul className="mb-4 list-disc pl-4 text-sm">
          <li>{t('settingsPage.noraDescription')}</li>
          <li>
            <Trans
              i18nKey="settingsPage.basedOnNora"
              components={{
                Hyperlink: (
                  <Hyperlink
                    linkTitle={t('settingsPage.noraOriginalRepo')}
                    link="https://github.com/Sandakan/Nora"
                  />
                )
              }}
            />
          </li>
          <li>
            <Trans
              i18nKey="settingsPage.noraInspiration"
              components={{
                Hyperlink: (
                  <Hyperlink
                    linkTitle={t('settingsPage.otoMusicOnPlayStore')}
                    link="https://play.google.com/store/apps/details?id=com.piyush.music"
                  />
                )
              }}
            />
          </li>
          <li>
            <Trans
              i18nKey="settingsPage.noraLicenseNotice"
              components={{
                Button: (
                  <Button
                    className="show-app-licence-btn about-link text-font-color-highlight-2 dark:text-dark-font-color-highlight-2! inline! w-fit cursor-pointer rounded-none! border-0! bg-transparent p-0! text-sm outline! outline-offset-1 hover:bg-transparent hover:underline focus:outline! dark:bg-transparent dark:hover:bg-transparent"
                    tooltipLabel={t('settingsPage.appLicense')}
                    clickHandler={() =>
                      changePromptMenuData(
                        true,
                        <>
                          <div className="mb-4 w-full text-center text-3xl font-medium">
                            {t('settingsPage.appLicense')}
                          </div>
                          <pre className="relative max-h-full w-full overflow-y-auto px-4">
                            {appLicense}
                          </pre>
                        </>,
                        'flex flex-col'
                      )
                    }
                  />
                )
              }}
            />
          </li>
        </ul>
        <div className="mt-12 flex flex-wrap items-center justify-center px-8">
          <Button
            iconName="new_releases"
            iconClassName="material-icons-round-outlined"
            className="release-notes-prompt-btn mb-4"
            label={t('settingsPage.releaseNotes')}
            clickHandler={() =>
              changePromptMenuData(true, <ReleaseNotesPrompt />, 'release-notes px-8 py-4')
            }
          />
          {appPreferences.autoUpdateEnabled && (
            <Button
              iconName={appUpdateInfo.state === 'DOWNLOADED' ? 'restart_alt' : 'system_update'}
              iconClassName="material-icons-round-outlined"
              className="check-for-updates-btn mb-4"
              label={
                appUpdateInfo.state === 'DOWNLOADED'
                  ? t('common.restartAndInstall', 'Restart & Install')
                  : appUpdateInfo.state === 'DOWNLOADING'
                    ? t('releaseNotesPrompt.downloadingUpdate', {
                        defaultValue: 'Downloading update... ({{progress}}%)',
                        progress:
                          typeof appUpdateInfo.downloadProgress === 'number'
                            ? appUpdateInfo.downloadProgress
                            : 0
                      })
                    : t('settingsPage.checkForUpdates', 'Check for updates')
              }
              isDisabled={
                appUpdateInfo.state === 'CHECKING' || appUpdateInfo.state === 'DOWNLOADING'
              }
              pendingAnimationOnDisabled={
                appUpdateInfo.state === 'CHECKING' || appUpdateInfo.state === 'DOWNLOADING'
              }
              clickHandler={() => {
                if (appUpdateInfo.state === 'DOWNLOADED') {
                  void window.api.appUpdates.quitAndInstallUpdate();
                } else {
                  void window.api.appUpdates.checkForUpdates({ isManual: true });
                }
              }}
            />
          )}
          <Button
            iconName="receipt_long"
            className="open-source-licenses-btn mb-4"
            label={t('settingsPage.openSourceLicenses')}
            clickHandler={() =>
              changePromptMenuData(
                true,
                <>
                  <div className="mb-4 w-full text-center text-3xl font-medium">
                    {t('settingsPage.openSourceLicenses')}
                  </div>
                  <div className="relative max-h-full w-full overflow-y-auto px-4 text-sm whitespace-pre-wrap">
                    {openSourceLicenses}
                  </div>
                </>,
                'flex flex-col'
              )
            }
          />
          <Button
            iconName="description"
            iconClassName="material-icons-round-outlined"
            className="about-link mb-4"
            label={t('settingsPage.openLogFile')}
            clickHandler={() => window.api.log.openLogFile()}
          />
          <Button
            label={t('settingsPage.openDevtools')}
            iconName="code"
            className="mb-4"
            clickHandler={() => window.api.settingsHelpers.openDevtools()}
          />
          <Button
            label={t('settingsPage.resyncLibrary')}
            iconName="sync"
            className="mb-4"
            clickHandler={() => window.api.audioLibraryControls.resyncSongsLibrary()}
          />
          <Button
            label={t('settingsPage.generatePalettes')}
            iconName="temp_preferences_custom"
            className="mb-4"
            clickHandler={() => window.api.audioLibraryControls.generatePalettes()}
          />
          <Button
            label={t('settingsPage.appShortcuts')}
            iconName="trail_length_short"
            className="mb-4"
            iconClassName="material-icons-round-outlined"
            clickHandler={() => changePromptMenuData(true, <AppShortcutsPrompt />)}
          />
        </div>

        <AppStats />

        <div className="about-buttons-container mb-4 flex flex-wrap justify-center">
          <Button
            label={t('settingsPage.resetApp')}
            iconName="auto_mode"
            className="mb-4"
            clickHandler={() =>
              changePromptMenuData(true, <ResetAppConfirmationPrompt />, 'confirm-app-reset')
            }
          />
          <Button
            label={t('settingsPage.clearOptionalData')}
            iconName="delete"
            className="mb-4"
            iconClassName="material-icons-round-outlined"
            clickHandler={() =>
              changePromptMenuData(true, <ClearLocalStoragePrompt />, 'confirm-app-reset')
            }
          />

          <Button
            label={t('settingsPage.clearHistory')}
            iconName="clear"
            className="mb-4"
            clickHandler={() => {
              changePromptMenuData(
                true,
                <SensitiveActionConfirmPrompt
                  title={t('settingsPage.confirmSongHistoryDeletion')}
                  content={<div>{t('settingsPage.songHistoryDeletionDisclaimer')}</div>}
                  confirmButton={{
                    label: t('settingsPage.clearHistory'),
                    clickHandler: () => {
                      window.api.audioLibraryControls
                        .clearSongHistory()
                        .then((res) => {
                          if (res.success) {
                            addNewNotifications([
                              {
                                id: 'songHistoryCleared',
                                duration: 5000,
                                content: <span>{t('settingsPage.songHistoryDeletionSuccess')}</span>
                              }
                            ]);
                          }
                          return changePromptMenuData(false);
                        })
                        .catch((err) => console.error(err));
                    }
                  }}
                />
              );
            }}
          />

          <Button
            label={t('settingsPage.exportAppData')}
            iconName="file_upload"
            className="mb-4"
            clickHandler={(_, setIsDisabled, setIsPending) => {
              setIsDisabled(true);
              setIsPending(true);

              return window.api.settingsHelpers
                .exportAppData()
                .finally(() => {
                  setIsDisabled(false);
                  setIsPending(false);
                })
                .catch((err) => console.error(err));
            }}
          />

          <Button
            label={t('settingsPage.importAppData')}
            iconName="publish"
            className="mr-0! mb-4"
            clickHandler={(_, setIsDisabled, setIsPending) => {
              setIsDisabled(true);
              setIsPending(true);

              return window.api.settingsHelpers
                .importAppData()
                .finally(() => {
                  setIsDisabled(false);
                  setIsPending(false);
                })
                .catch((err) => console.error(err));
            }}
          />
        </div>
        <div className="about-description mt-4 text-sm font-light">
          <div>
            <Trans
              i18nKey="settingsPage.contact"
              components={{
                Hyperlink: (
                  <Hyperlink
                    link={`${bugs.url}/new/choose`}
                    linkTitle={t('settingsPage.createIssueOnNoraXGithubRepo')}
                  />
                )
              }}
            />
          </div>
        </div>
      </div>
    </li>
  );
};

export default AboutSettings;
