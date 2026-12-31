import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import MainContainer from '../MainContainer';
import AboutSettings from './Settings/AboutSettings';
import AccessibilitySettings from './Settings/AccessibilitySettings';
import AccountsSettings from './Settings/AccountsSettings';
import AdvancedSettings from './Settings/AdvancedSettings';
import AppearanceSettings from './Settings/AppearanceSettings';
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

// Mount distant sections on demand so opening Settings does not start every query.
function DeferredSettingsSection({ children }: { children: ReactNode }) {
  const placeholder = useRef<HTMLLIElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (visible || !placeholder.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(placeholder.current);
    return () => observer.disconnect();
  }, [visible]);
  return visible ? (
    children
  ) : (
    <li ref={placeholder} className="mb-16 min-h-40" aria-hidden="true" />
  );
}

const SettingsPage = () => {
  const { t } = useTranslation();
  return (
    <MainContainer className="main-container settings-container appear-from-bottom text-font-color-black dark:text-font-color-white mb-0! h-fit! [scrollbar-gutter:stable] pr-8 pb-8">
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
          <DeferredSettingsSection>
            <AudioPlaybackSettings />
          </DeferredSettingsSection>

          {/* ? RECOMMENDATION SETTINGS */}
          <DeferredSettingsSection>
            <RecommendationSettings />
          </DeferredSettingsSection>

          {/* ? ACCOUNTS SETTINGS */}
          <DeferredSettingsSection>
            <AccountsSettings />
          </DeferredSettingsSection>

          {/* ? LYRICS SETTINGS */}
          <DeferredSettingsSection>
            <LyricsSettings />
          </DeferredSettingsSection>

          {/* ? EQUALIZER SETTINGS */}
          <DeferredSettingsSection>
            <EqualizerSettings />
          </DeferredSettingsSection>

          {/* DEFAULT PAGE SETTINGS */}
          <DeferredSettingsSection>
            <DefaultPageSettings />
          </DeferredSettingsSection>

          {/* ? PREFERENCES SETTINGS */}
          <DeferredSettingsSection>
            <PreferencesSettings />
          </DeferredSettingsSection>

          {/* ? ACCESSIBILITY SETTINGS */}
          <DeferredSettingsSection>
            <AccessibilitySettings />
          </DeferredSettingsSection>

          {/* PERFORMANCE SETTINGS */}
          <DeferredSettingsSection>
            <PerformanceSettings />
          </DeferredSettingsSection>

          {/* STARTUP SETTINGS */}
          <DeferredSettingsSection>
            <StartupSettings />
          </DeferredSettingsSection>

          {/* STORAGE SETTINGS */}
          <DeferredSettingsSection>
            <StorageSettings />
          </DeferredSettingsSection>

          {/* ADVANCED SETTINGS */}
          <DeferredSettingsSection>
            <AdvancedSettings />
          </DeferredSettingsSection>

          {/* ABOUT SETTINGS */}
          <DeferredSettingsSection>
            <AboutSettings />
          </DeferredSettingsSection>
        </ul>
      </>
    </MainContainer>
  );
};

export default SettingsPage;
