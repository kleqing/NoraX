// @vitest-environment happy-dom
import { DEFAULT_UI_PREFERENCES } from '@common/userSettingsDefaults';
import en from '@renderer/assets/locales/en/en.json';
import viLocale from '@renderer/assets/locales/vi/vi.json';
import AudioFadesSettings from '@renderer/components/SettingsPage/Settings/AudioFadesSettings';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { preferences, setPreference, translations } = vi.hoisted(() => ({
  preferences: {} as Preferences,
  setPreference: vi.fn(),
  translations: {} as Record<string, string>
}));
vi.mock('@renderer/hooks/useSettings', () => ({
  useUiPreferences: () => ({ preferences, setPreference })
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => translations[key] ?? key })
}));

describe('dedicated Audio fades section', () => {
  let root: Root;
  let container: HTMLDivElement;
  const input = (id: string) => container.querySelector<HTMLInputElement>(`#${id}`)!;
  async function render() {
    await act(async () =>
      root.render(createElement('ul', null, createElement(AudioFadesSettings)))
    );
  }
  async function change(element: HTMLInputElement, value: string) {
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(element, value);
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    Object.assign(preferences, DEFAULT_UI_PREFERENCES);
    for (const key of Object.keys(translations)) delete translations[key];
    setPreference.mockReset();
    setPreference.mockImplementation(
      (key: keyof Preferences, value: Preferences[keyof Preferences]) => {
        Object.assign(preferences, { [key]: value });
      }
    );
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await render();
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  it('starts Off with all three durations visible, accessible and disabled', () => {
    expect(container.querySelector('#audio-fades-settings-container')).not.toBeNull();
    expect(input('enableAudioFades').checked).toBe(false);
    for (const [key, value, minimum, maximum, step] of [
      ['trackFadeInMs', '500', '100', '5000', '100'],
      ['trackFadeOutMs', '1000', '100', '5000', '100'],
      ['playPauseFadeMs', '250', '50', '500', '50']
    ]) {
      expect(input(key).value).toBe(value);
      expect(input(key).matches(':disabled')).toBe(true);
      expect(input(`${key}-slider`).matches(':disabled')).toBe(true);
      expect(input(key).min).toBe(minimum);
      expect(input(key).max).toBe(maximum);
      expect(input(key).step).toBe(step);
      const labelId = input(key).getAttribute('aria-labelledby');
      const descriptionId = input(key).getAttribute('aria-describedby');
      expect(container.querySelector(`#${labelId}`)?.textContent).toBeTruthy();
      expect(container.querySelector(`#${descriptionId}`)?.textContent).toBeTruthy();
    }
    expect(setPreference).not.toHaveBeenCalled();
  });
  it('toggles only the explicit switch and retains configured values when turned Off', async () => {
    preferences.trackFadeInMs = 2300;
    await render();
    await act(async () => input('enableAudioFades').closest('label')!.click());
    expect(setPreference).toHaveBeenCalledExactlyOnceWith('enableAudioFades', true);
    await render();
    expect(input('trackFadeInMs').matches(':disabled')).toBe(false);
    expect(input('trackFadeInMs').value).toBe('2300');
    await act(async () => input('enableAudioFades').closest('label')!.click());
    await render();
    expect(input('trackFadeInMs').matches(':disabled')).toBe(true);
    expect(preferences.trackFadeInMs).toBe(2300);
    expect(setPreference.mock.calls.map(([key]) => key)).toEqual([
      'enableAudioFades',
      'enableAudioFades'
    ]);
  });
  it('commits numeric edits on blur, normalizes step and preserves sibling durations', async () => {
    preferences.enableAudioFades = true;
    await render();
    const number = input('trackFadeInMs');
    await act(async () => number.focus());
    await change(number, '1350');
    expect(setPreference).not.toHaveBeenCalled();
    await act(async () => number.blur());
    expect(setPreference).toHaveBeenCalledExactlyOnceWith('trackFadeInMs', 1400);
    expect(preferences.trackFadeOutMs).toBe(1000);
    expect(preferences.playPauseFadeMs).toBe(250);
  });
  it('supports range edits without changing the enable switch', async () => {
    preferences.enableAudioFades = true;
    await render();
    await change(input('playPauseFadeMs-slider'), '350');
    expect(setPreference).toHaveBeenCalledExactlyOnceWith('playPauseFadeMs', 350);
    expect(preferences.enableAudioFades).toBe(true);
  });
  it('discards empty and Escape-cancelled number drafts', async () => {
    preferences.enableAudioFades = true;
    await render();
    const number = input('trackFadeOutMs');
    await act(async () => number.focus());
    await change(number, '');
    await act(async () => number.blur());
    expect(number.value).toBe('1000');
    expect(setPreference).not.toHaveBeenCalled();
    await act(async () => number.focus());
    await change(number, '3000');
    await act(async () =>
      number.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    );
    expect(number.value).toBe('1000');
    expect(setPreference).not.toHaveBeenCalled();
  });
  it('does not save disabled range controls even for a synthetic edit', async () => {
    await change(input('trackFadeInMs-slider'), '1200');
    expect(setPreference).not.toHaveBeenCalled();
  });

  it.each([
    ['en', en],
    ['vi', viLocale]
  ] as const)(
    'explains the new enabled-only fades with a 250 ms Play/Pause default in %s',
    async (_language, locale) => {
      Object.assign(translations, {
        'settingsPage.audioFadesHelp': locale.settingsPage.audioFadesHelp,
        'settingsPage.audioFadeValuesRetained': locale.settingsPage.audioFadeValuesRetained
      });
      await render();
      expect(input('enableAudioFades').checked).toBe(false);
      expect(container.textContent).toContain(locale.settingsPage.audioFadeValuesRetained);
      const help = container.querySelector<HTMLButtonElement>('[data-tooltip-touch]')!;
      expect(help.getAttribute('data-norax-tooltip')).toContain('250 ms');
      expect(input('playPauseFadeMs').value).toBe('250');
      expect(input('playPauseFadeMs').disabled).toBe(true);
      expect(setPreference).not.toHaveBeenCalled();
    }
  );
});
