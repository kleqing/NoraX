import {
  AUDIO_FADE_LIMITS,
  normalizeAudioFadeDuration,
  normalizeAudioFadeSettings,
  type AudioFadeDurationKey
} from '@common/audioFades';
import { useUiPreferences } from '@renderer/hooks/useSettings';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';

import Checkbox from '../../Checkbox';
import { HelpTooltip } from '../../Tooltip';

function FadeDurationControl({
  settingKey,
  value,
  disabled,
  label,
  description,
  onChange
}: {
  settingKey: AudioFadeDurationKey;
  value: number;
  disabled: boolean;
  label: string;
  description: string;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(value.toString());
  const discardNextBlur = useRef(false);
  useEffect(() => setDraft(value.toString()), [value]);
  const limits = AUDIO_FADE_LIMITS[settingKey];
  const descriptionId = `${settingKey}-description`;
  const labelId = `${settingKey}-label`;
  const commitDraft = () => {
    if (discardNextBlur.current) {
      discardNextBlur.current = false;
      setDraft(value.toString());
      return;
    }
    const numeric = Number(draft);
    if (!draft.trim() || !Number.isFinite(numeric)) {
      setDraft(value.toString());
      return;
    }
    const normalized = normalizeAudioFadeDuration(settingKey, numeric);
    setDraft(normalized.toString());
    if (normalized !== value) onChange(normalized);
  };
  return (
    <div className="mb-5 last:mb-0">
      <div id={labelId} className="font-medium">
        {label}
      </div>
      <p id={descriptionId} className="mt-1 text-sm opacity-70">
        {description}
      </p>
      <div className="mt-3 flex items-center gap-4">
        <input
          type="range"
          disabled={disabled}
          id={`${settingKey}-slider`}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          min={limits.min}
          max={limits.max}
          step={limits.step}
          value={value}
          onChange={(event) =>
            onChange(normalizeAudioFadeDuration(settingKey, event.target.valueAsNumber))
          }
          style={
            {
              '--seek-before-width': `${((value - limits.min) / (limits.max - limits.min)) * 100}%`
            } as CSSProperties
          }
          className="thumb-visible before:bg-font-color-highlight dark:before:bg-dark-font-color-highlight relative h-6 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent p-0 outline-offset-2 before:pointer-events-none before:absolute before:top-1/2 before:left-0 before:h-1 before:w-[var(--seek-before-width)] before:-translate-y-1/2 before:rounded-full focus-visible:outline! disabled:cursor-not-allowed"
        />
        <div className="flex shrink-0 items-center gap-2">
          <input
            type="number"
            disabled={disabled}
            id={settingKey}
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
            min={limits.min}
            max={limits.max}
            step={limits.step}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitDraft}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                discardNextBlur.current = true;
                setDraft(value.toString());
                event.currentTarget.blur();
              }
            }}
            className="border-background-color-2 bg-background-color-2/25 dark:border-dark-background-color-2 dark:bg-dark-background-color-2/25 w-24 rounded-md border-2 px-2 py-1 text-right outline-offset-2 focus-visible:outline! disabled:cursor-not-allowed"
          />
          <span className="text-sm opacity-70">ms</span>
        </div>
      </div>
      <div className="mt-1 flex justify-between text-xs opacity-60">
        <span>{limits.min} ms</span>
        <span>{limits.max} ms</span>
      </div>
    </div>
  );
}

const AudioFadesSettings = () => {
  const { preferences, setPreference } = useUiPreferences();
  const settings = normalizeAudioFadeSettings(preferences);
  const { t } = useTranslation();
  const controls = [
    { key: 'trackFadeInMs', label: 'audioFadeIn', description: 'audioFadeInDescription' },
    { key: 'trackFadeOutMs', label: 'audioFadeOut', description: 'audioFadeOutDescription' },
    {
      key: 'playPauseFadeMs',
      label: 'audioPlayPauseFade',
      description: 'audioPlayPauseFadeDescription'
    }
  ] as const;
  return (
    <li
      className="main-container audio-fades-settings-container mb-16"
      id="audio-fades-settings-container"
    >
      <div className="title-container text-font-color-highlight dark:text-dark-font-color-highlight mt-1 mb-4 flex items-center text-2xl font-medium">
        <span className="material-icons-round-outlined mr-2" aria-hidden="true">
          graphic_eq
        </span>
        {t('settingsPage.audioFades')}
      </div>
      <div className="max-w-2xl pl-2">
        <p className="description text-sm opacity-80">{t('settingsPage.audioFadesDescription')}</p>
        <div className="flex items-center">
          <Checkbox
            id="enableAudioFades"
            isChecked={settings.enableAudioFades}
            checkedStateUpdateFunction={(enabled) => setPreference('enableAudioFades', enabled)}
            labelContent={t('settingsPage.enableAudioFades')}
          />
          <div className="mt-4">
            <HelpTooltip content={t('settingsPage.audioFadesHelp')} />
          </div>
        </div>
        <fieldset
          disabled={!settings.enableAudioFades}
          className="mt-6 min-w-0 disabled:opacity-50"
        >
          <legend className="sr-only">{t('settingsPage.audioFadeDurations')}</legend>
          {controls.map(({ key, label, description }) => (
            <FadeDurationControl
              key={key}
              settingKey={key}
              value={settings[key]}
              disabled={!settings.enableAudioFades}
              label={t(`settingsPage.${label}`)}
              description={t(`settingsPage.${description}`)}
              onChange={(duration) => {
                if (settings.enableAudioFades) setPreference(key, duration);
              }}
            />
          ))}
        </fieldset>
        <p className="mt-3 text-xs opacity-70">{t('settingsPage.audioFadeValuesRetained')}</p>
      </div>
    </li>
  );
};

export default AudioFadesSettings;
