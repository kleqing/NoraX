// @vitest-environment happy-dom
import { DEFAULT_UI_PREFERENCES } from '@common/userSettingsDefaults';
import PreferencesSettings from '@renderer/components/SettingsPage/Settings/PreferencesSettings';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { setPreference, preferences } = vi.hoisted(() => ({
  setPreference: vi.fn(),
  preferences: {} as Preferences
}));
vi.mock('@renderer/hooks/useSettings', () => ({
  useUiPreferences: () => ({ preferences, setPreference })
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) =>
      ({
        'common.playlist_one': 'playlist',
        'common.album_one': 'album',
        'common.genre_one': 'genre',
        'common.search': 'search'
      })[key] ?? key
  })
}));

describe('Scrolling titles preference controls', () => {
  let root: Root;
  let container: HTMLElement;
  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    setPreference.mockClear();
    Object.assign(preferences, DEFAULT_UI_PREFERENCES, {
      enableScrollingLabels: true,
      scrollingTitleAreas: { playlist: true, album: false, genre: false, search: true }
    });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
      root.render(createElement('ul', null, createElement(PreferencesSettings)))
    );
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  it('keeps stored lowercase area choices while presenting capitalized labels', async () => {
    const playlist = container.querySelector<HTMLInputElement>('#scrolling-titles-playlist')!;
    const album = container.querySelector<HTMLInputElement>('#scrolling-titles-album')!;
    expect(playlist.checked).toBe(true);
    expect(album.checked).toBe(false);
    expect(container.querySelector<HTMLInputElement>('#scrolling-titles-search')?.checked).toBe(
      true
    );
    const albumLabel = album.closest('label')!;
    expect(albumLabel.textContent).toContain('Album');
    await act(async () => albumLabel.querySelector<HTMLElement>('.info')!.click());
    expect(setPreference).toHaveBeenCalledExactlyOnceWith('scrollingTitleAreas', {
      playlist: true,
      album: true,
      genre: false,
      search: true
    });
    expect(preferences.scrollingTitleAreas?.album).toBe(false);
  });
  it('retains keyboard toggling and keeps the Player choice independent of the areas', async () => {
    const player = container.querySelector<HTMLInputElement>('#enableScrollingLabels')!;
    const label = player.closest('label')!;
    await act(async () => {
      label.focus();
      label.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(setPreference).toHaveBeenCalledExactlyOnceWith('enableScrollingLabels', false);
    expect(preferences.scrollingTitleAreas).toEqual({
      playlist: true,
      album: false,
      genre: false,
      search: true
    });
  });
});
