export interface AudioFadeSettings {
  enableAudioFades: boolean;
  trackFadeInMs: number;
  trackFadeOutMs: number;
  playPauseFadeMs: number;
}

export type AudioFadeDurationKey = Exclude<keyof AudioFadeSettings, 'enableAudioFades'>;

export const AUDIO_FADE_LIMITS = {
  trackFadeInMs: { min: 100, defaultValue: 500, max: 5000, step: 100 },
  trackFadeOutMs: { min: 100, defaultValue: 1000, max: 5000, step: 100 },
  playPauseFadeMs: { min: 50, defaultValue: 250, max: 500, step: 50 }
} as const;

export const DEFAULT_AUDIO_FADE_SETTINGS: AudioFadeSettings = {
  enableAudioFades: false,
  trackFadeInMs: AUDIO_FADE_LIMITS.trackFadeInMs.defaultValue,
  trackFadeOutMs: AUDIO_FADE_LIMITS.trackFadeOutMs.defaultValue,
  playPauseFadeMs: AUDIO_FADE_LIMITS.playPauseFadeMs.defaultValue
};

/** Treat persisted/IPC input as untrusted; never send non-finite or unbounded ramps to native. */
export function normalizeAudioFadeDuration(key: AudioFadeDurationKey, value: unknown): number {
  const limits = AUDIO_FADE_LIMITS[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) return limits.defaultValue;
  const clamped = Math.min(limits.max, Math.max(limits.min, value));
  return Math.min(
    limits.max,
    Math.max(limits.min, Math.round(clamped / limits.step) * limits.step)
  );
}

export function normalizeAudioFadeSettings(
  input?: Partial<AudioFadeSettings> | null
): AudioFadeSettings {
  const settings = typeof input === 'object' && input !== null ? input : {};
  return {
    enableAudioFades: settings.enableAudioFades === true,
    trackFadeInMs: normalizeAudioFadeDuration('trackFadeInMs', settings.trackFadeInMs),
    trackFadeOutMs: normalizeAudioFadeDuration('trackFadeOutMs', settings.trackFadeOutMs),
    playPauseFadeMs: normalizeAudioFadeDuration('playPauseFadeMs', settings.playPauseFadeMs)
  };
}
