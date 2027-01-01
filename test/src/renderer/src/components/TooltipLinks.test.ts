import en from '@renderer/assets/locales/en/en.json';
import viLocale from '@renderer/assets/locales/vi/vi.json';
// @vitest-environment happy-dom
import Button from '@renderer/components/Button';
import Hyperlink from '@renderer/components/Hyperlink';
import SongAdditionalInfoItem from '@renderer/components/SongInfoPage/SongAdditionalInfoItem';
import { TooltipProvider } from '@renderer/components/Tooltip';
import { AppUpdateContext, type AppUpdateContextType } from '@renderer/contexts/AppUpdateContext';
import { createInstance, type i18n } from 'i18next';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider, Trans } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { preferences } = vi.hoisted(() => ({ preferences: { doNotVerifyWhenOpeningLinks: false } }));
vi.mock('@renderer/hooks/useSettings', () => ({ useUiPreferences: () => ({ preferences }) }));
vi.mock('@floating-ui/dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@floating-ui/dom')>();
  return {
    ...actual,
    computePosition: vi.fn(async () => ({ x: 20, y: 40, middlewareData: {} })),
    autoUpdate: vi.fn((_reference, _floating, update: () => void) => {
      update();
      return () => {};
    })
  };
});

describe('translated About links and remaining tooltip triggers', () => {
  let root: Root;
  let container: HTMLElement;
  let i18n: i18n;
  const changePromptMenuData = vi.fn();
  const openInBrowser = vi.fn();
  const tooltip = () => container.querySelector('[role="tooltip"]');
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    document.body.innerHTML = '<div id="root"></div>';
    container = document.getElementById('root')!;
    root = createRoot(container);
    preferences.doNotVerifyWhenOpeningLinks = false;
    Object.defineProperty(window, 'api', {
      configurable: true,
      value: { settingsHelpers: { openInBrowser } }
    });
    i18n = createInstance();
    await i18n.init({
      lng: 'en',
      fallbackLng: 'en',
      initAsync: false,
      resources: { en: { translation: en }, vi: { translation: viLocale } },
      interpolation: { escapeValue: false }
    });
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    Reflect.deleteProperty(window, 'api');
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });
  async function render(children: ReactNode) {
    await act(async () =>
      root.render(
        createElement(
          I18nextProvider,
          { i18n },
          createElement(
            AppUpdateContext.Provider,
            {
              value: { changePromptMenuData } as AppUpdateContextType
            },
            createElement(TooltipProvider, { children })
          )
        )
      )
    );
  }
  async function hover(element: Element) {
    await act(async () => {
      element.dispatchEvent(
        new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
      );
      await vi.advanceTimersByTimeAsync(350);
    });
  }
  it.each(['en', 'vi'])(
    'shows explicit MIT help with real translated children (%s)',
    async (language) => {
      await i18n.changeLanguage(language);
      const showLicense = vi.fn();
      await render(
        createElement(Trans, {
          i18nKey: 'settingsPage.noraLicenseNotice',
          components: {
            Button: createElement(Button, {
              tooltipLabel: i18n.t('settingsPage.appLicense'),
              clickHandler: showLicense
            })
          }
        })
      );
      const button = container.querySelector('button')!;
      expect(button.textContent).toContain('MIT');
      expect(button.hasAttribute('title')).toBe(false);
      await hover(button.querySelector('span')!);
      expect(tooltip()?.textContent).toBe(i18n.t('settingsPage.appLicense'));
      await act(async () => button.click());
      expect(showLicense).toHaveBeenCalledOnce();
    }
  );
  it('shows the target URL for translated Hyperlinks and preserves link confirmation', async () => {
    const url = 'https://github.com/Sandakan/Nora';
    await render(
      createElement(Trans, {
        i18nKey: 'settingsPage.basedOnNora',
        components: {
          Hyperlink: createElement(Hyperlink, { link: url, linkTitle: 'Nora repository' })
        }
      })
    );
    const link = container.querySelector<HTMLElement>('[role="link"]')!;
    expect(link.textContent).toBe('Nora');
    expect(link.hasAttribute('title')).toBe(false);
    await hover(link);
    expect(tooltip()?.textContent).toBe(url);
    await act(async () => link.click());
    expect(changePromptMenuData).toHaveBeenCalledOnce();
    expect(changePromptMenuData.mock.calls[0][0]).toBe(true);
    expect(changePromptMenuData.mock.calls[0][1].props).toMatchObject({
      link: url,
      title: 'Nora repository'
    });
    expect(openInBrowser).not.toHaveBeenCalled();
  });
  it('opens Hyperlink help on focus and retains direct Enter activation', async () => {
    preferences.doNotVerifyWhenOpeningLinks = true;
    const url = 'https://example.com/details';
    await render(createElement(Hyperlink, { link: url, label: 'Details' }));
    const link = container.querySelector<HTMLElement>('[role="link"]')!;
    await act(async () => link.focus());
    expect(tooltip()?.textContent).toBe(url);
    expect(link.getAttribute('aria-describedby')).toBe(tooltip()?.id);
    await act(async () =>
      link.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))
    );
    expect(openInBrowser).toHaveBeenCalledExactlyOnceWith(url);
    expect(changePromptMenuData).not.toHaveBeenCalled();
  });
  it('exposes additional song information help to keyboard without changing the value', async () => {
    await render(
      createElement(SongAdditionalInfoItem, {
        label: 'Sample rate',
        value: '48000 Hz',
        technicalLabel: 'sampleRate',
        tooltip: 'Samples per second'
      })
    );
    const button = container.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Sample rate');
    await act(async () => button.focus());
    expect(tooltip()?.textContent).toBe('sampleRate — Samples per second');
    expect(container.textContent).toContain('48000 Hz');
  });
});
