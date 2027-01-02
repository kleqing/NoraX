import {
  AUDIO_FADE_LIMITS,
  DEFAULT_AUDIO_FADE_SETTINGS,
  normalizeAudioFadeDuration,
  normalizeAudioFadeSettings
} from '@common/audioFades';
import { DEFAULT_UI_PREFERENCES } from '@common/userSettingsDefaults';
import { describe, expect, it } from 'vitest';

describe('audio fade settings normalization', () => {
  it('defaults to Off with the agreed durations for absent or legacy settings', () => {
    expect(normalizeAudioFadeSettings()).toEqual(DEFAULT_AUDIO_FADE_SETTINGS);
    expect(normalizeAudioFadeSettings(null)).toEqual(DEFAULT_AUDIO_FADE_SETTINGS);
    expect(DEFAULT_UI_PREFERENCES).toMatchObject({
      enableAudioFades: false,
      trackFadeInMs: 500,
      trackFadeOutMs: 1000,
      playPauseFadeMs: 250
    });
  });
  it('only enables fades for an explicit boolean true', () => {
    for (const value of ['true', 1, {}, null, undefined, false]) {
      expect(
        normalizeAudioFadeSettings({ enableAudioFades: value as boolean }).enableAudioFades
      ).toBe(false);
    }
    expect(normalizeAudioFadeSettings({ enableAudioFades: true }).enableAudioFades).toBe(true);
  });
  it.each(Object.entries(AUDIO_FADE_LIMITS))(
    'clamps %s and rounds to its allowed step',
    (key, limits) => {
      const field = key as keyof typeof AUDIO_FADE_LIMITS;
      expect(normalizeAudioFadeDuration(field, -1)).toBe(limits.min);
      expect(normalizeAudioFadeDuration(field, 1_000_000)).toBe(limits.max);
      expect(normalizeAudioFadeDuration(field, limits.min + limits.step * 0.6)).toBe(
        limits.min + limits.step
      );
      expect(normalizeAudioFadeDuration(field, limits.defaultValue)).toBe(limits.defaultValue);
      for (const invalid of [NaN, Infinity, -Infinity, '1000', null, undefined]) {
        expect(normalizeAudioFadeDuration(field, invalid)).toBe(limits.defaultValue);
      }
    }
  );
  it('retains durations when switching Off without mutating input', () => {
    const settings = {
      enableAudioFades: false,
      trackFadeInMs: 1500,
      trackFadeOutMs: 2000,
      playPauseFadeMs: 250
    };
    const snapshot = { ...settings };
    expect(normalizeAudioFadeSettings(settings)).toEqual(snapshot);
    expect(settings).toEqual(snapshot);
  });
});
