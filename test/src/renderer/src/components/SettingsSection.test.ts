import SettingsSection from '@renderer/components/SettingsPage/SettingsSection';
import { SettingsSectionViewportContext } from '@renderer/components/SettingsPage/SettingsSectionViewportContext';
import { createElement, useContext } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

describe('initial Settings section contents', () => {
  it('renders controls before any viewport observer or idle callback runs', () => {
    const markup = renderToStaticMarkup(
      createElement(SettingsSection, {
        section: 'preferences',
        children: createElement(
          'li',
          null,
          createElement('h2', null, 'Preferences'),
          createElement(
            'label',
            null,
            'Scrolling titles',
            createElement('input', { type: 'checkbox' })
          )
        )
      })
    );
    expect(markup).toContain('Preferences');
    expect(markup).toContain('Scrolling titles');
    expect(markup).toContain('type="checkbox"');
    expect(markup).not.toContain('aria-hidden');
    expect(markup).not.toContain('min-height');
  });

  it('can show content while expensive proximity-gated work is still disabled', () => {
    function StorageContents() {
      const near = useContext(SettingsSectionViewportContext);
      return createElement(
        'li',
        null,
        'Storage controls',
        createElement('span', null, near ? 'scan allowed' : 'waiting for proximity')
      );
    }
    const markup = renderToStaticMarkup(
      createElement(SettingsSection, {
        section: 'storage',
        children: createElement(StorageContents)
      })
    );
    expect(markup).toContain('Storage controls');
    expect(markup).toContain('waiting for proximity');
    expect(markup).not.toContain('scan allowed');
  });
});
