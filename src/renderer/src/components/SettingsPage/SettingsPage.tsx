import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import MainContainer from '../MainContainer';
import AboutSettings from './Settings/AboutSettings';
import AccessibilitySettings from './Settings/AccessibilitySettings';
import AccountsSettings from './Settings/AccountsSettings';
import AdvancedSettings from './Settings/AdvancedSettings';
import AppearanceSettings from './Settings/AppearanceSettings';
import AudioFadesSettings from './Settings/AudioFadesSettings';
import AudioPlaybackSettings from './Settings/AudioPlaybackSettings';
import DefaultPageSettings from './Settings/DefaultPageSettings';
import EqualizerSettings from './Settings/EqualizerSettings';
import LanguageSettings from './Settings/LanguageSettings';
import LyricsSettings from './Settings/LyricsSettings';
import PerformanceSettings from './Settings/PerformanceSettings';
import PreferencesSettings from './Settings/PreferencesSettings';
import RecommendationSettings from './Settings/RecommendationSettings';
import StartupSettings from './Settings/StartupSettings';
import StorageSettings from './Settings/StorageSettings';
import SettingsSection from './SettingsSection';

const SettingsPage = () => {
  const { t } = useTranslation();
  const pageRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const page = pageRef.current;
    if (
      !page ||
      page.closest('.reduced-motion') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const animation = page.animate(
      [
        { opacity: 0, transform: 'translateY(2rem)' },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 250, easing: 'ease', fill: 'none' }
    );
    return () => animation.cancel();
  }, []);
  return (
    <MainContainer
      ref={pageRef}
      className="main-container settings-container text-font-color-black dark:text-font-color-white mb-0! h-fit! [scrollbar-gutter:stable] pr-8 pb-8"
    >
      <>
        <div className="title-container text-font-color-highlight dark:text-dark-font-color-highlight mt-1 mb-4 flex items-center justify-between text-3xl font-medium">
          {t('settingsPage.settings')}
        </div>

        <ul className="pl-4">
          {/*  APPEARANCE SETTINGS */}
          <AppearanceSettings />

          {/*  LANGUAGE SETTINGS */}
          <LanguageSettings />

          {/* ? AUDIO PLAYBACK SETTINGS */}
          <SettingsSection section="audioplayback">
            <AudioPlaybackSettings />
          </SettingsSection>

          <SettingsSection section="audiofades">
            <AudioFadesSettings />
          </SettingsSection>

          {/* ? RECOMMENDATION SETTINGS */}
          <SettingsSection section="recommendation">
            <RecommendationSettings />
          </SettingsSection>

          {/* ? ACCOUNTS SETTINGS */}
          <SettingsSection section="accounts">
            <AccountsSettings />
          </SettingsSection>

          {/* ? LYRICS SETTINGS */}
          <SettingsSection section="lyrics">
            <LyricsSettings />
          </SettingsSection>

          {/* ? EQUALIZER SETTINGS */}
          <SettingsSection section="equalizer">
            <EqualizerSettings />
          </SettingsSection>

          {/* DEFAULT PAGE SETTINGS */}
          <SettingsSection section="defaultpage">
            <DefaultPageSettings />
          </SettingsSection>

          {/* ? PREFERENCES SETTINGS */}
          <SettingsSection section="preferences">
            <PreferencesSettings />
          </SettingsSection>

          {/* ? ACCESSIBILITY SETTINGS */}
          <SettingsSection section="accessibility">
            <AccessibilitySettings />
          </SettingsSection>

          {/* PERFORMANCE SETTINGS */}
          <SettingsSection section="performance">
            <PerformanceSettings />
          </SettingsSection>

          {/* STARTUP SETTINGS */}
          <SettingsSection section="startup">
            <StartupSettings />
          </SettingsSection>

          {/* STORAGE SETTINGS */}
          <SettingsSection section="storage">
            <StorageSettings />
          </SettingsSection>

          {/* ADVANCED SETTINGS */}
          <SettingsSection section="advanced">
            <AdvancedSettings />
          </SettingsSection>

          {/* ABOUT SETTINGS */}
          <SettingsSection section="about">
            <AboutSettings />
          </SettingsSection>
        </ul>
      </>
    </MainContainer>
  );
};

export default SettingsPage;
