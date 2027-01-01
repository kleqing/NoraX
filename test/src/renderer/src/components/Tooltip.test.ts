// @vitest-environment happy-dom
import { autoUpdate, computePosition } from '@floating-ui/dom';
import Button from '@renderer/components/Button';
import Checkbox from '@renderer/components/Checkbox';
import { HelpTooltip, TooltipProvider } from '@renderer/components/Tooltip';
import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@floating-ui/dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@floating-ui/dom')>();
  return {
    ...actual,
    computePosition: vi.fn(async () => ({ x: 18, y: 32, middlewareData: {} })),
    autoUpdate: vi.fn((_reference, _floating, update: () => void) => {
      update();
      return cleanup;
    })
  };
});
const cleanup = vi.fn();

describe('shared tooltip overlay', () => {
  let root: Root;
  let container: HTMLElement;
  let navigate: () => void;
  const unsubscribe = vi.fn();
  const subscribe = (close: () => void) => {
    navigate = close;
    return unsubscribe;
  };
  const tooltip = () => document.querySelector<HTMLElement>('[role="tooltip"]');
  const pointer = (element: Element, type: string) =>
    element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse' }));
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    document.body.innerHTML = '<div id="root"></div>';
    container = document.getElementById('root')!;
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });
  async function render(children: React.ReactNode) {
    await act(async () => {
      root.render(
        createElement(
          StrictMode,
          null,
          createElement(TooltipProvider, { subscribeToNavigation: subscribe, children })
        )
      );
    });
  }
  async function focus(element: HTMLElement) {
    await act(async () => element.focus());
  }
  it('renders accessible help and portals beside the app under the dynamic theme root', async () => {
    await render(
      createElement(
        'section',
        { style: { overflow: 'hidden' } },
        createElement(HelpTooltip, { content: 'Explanation\nSecond line' })
      )
    );
    const button = container.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('common.help');
    expect(button.hasAttribute('title')).toBe(false);
    await focus(button);
    expect(tooltip()?.parentElement).toBe(container);
    expect(tooltip()?.textContent).toBe('Explanation\nSecond line');
    expect(button.getAttribute('aria-describedby')).toBe(tooltip()?.id);
    expect(tooltip()?.style.left).toBe('18px');
    expect(tooltip()?.dataset.positioned).toBe('true');
    const options = vi.mocked(computePosition).mock.calls[0][2]!;
    expect(options.strategy).toBe('fixed');
    expect(options.middleware?.map((value) => value && value.name)).toEqual([
      'offset',
      'flip',
      'shift',
      'size',
      'hide'
    ]);
    container.style.setProperty('--background-color-1', '200 50% 30%');
    document.documentElement.classList.add('dark');
    expect(tooltip()?.parentElement?.style.getPropertyValue('--background-color-1')).toBe(
      '200 50% 30%'
    );
    expect(tooltip()?.textContent).toBe('Explanation\nSecond line');
    document.documentElement.classList.remove('dark');
  });
  it('keeps a thousand inactive buttons free of floating observers and retains child renders', async () => {
    let renders = 0;
    function Rows() {
      renders++;
      return createElement(
        'section',
        null,
        Array.from({ length: 1000 }, (_, key) =>
          createElement(Button, {
            key,
            iconName: 'play_arrow',
            tooltipLabel: `Action ${key}`,
            clickHandler: () => {}
          })
        )
      );
    }
    await render(createElement(Rows));
    const initialRenders = renders;
    expect(autoUpdate).not.toHaveBeenCalled();
    expect(tooltip()).toBeNull();
    const buttons = container.querySelectorAll('button');
    await act(async () => {
      pointer(buttons[0], 'pointerover');
      await vi.advanceTimersByTimeAsync(350);
    });
    expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(1);
    expect(autoUpdate).toHaveBeenCalledOnce();
    expect(renders).toBe(initialRenders);
    expect(buttons[0].getAttribute('aria-label')).toBe('Action 0');
    await focus(buttons[999]);
    expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(1);
    expect(tooltip()?.textContent).toBe('Action 999');
    expect(cleanup).toHaveBeenCalledOnce();
    expect(renders).toBe(initialRenders);
  });
  it('cancels pending route hovers and retires the active overlay on navigation', async () => {
    await render(createElement(HelpTooltip, { content: 'Help' }));
    const button = container.querySelector('button')!;
    await act(async () => {
      pointer(button, 'pointerover');
      navigate();
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(tooltip()).toBeNull();
    await focus(button);
    await act(async () => navigate());
    expect(tooltip()?.dataset.open).toBe('false');
    expect(button.hasAttribute('aria-describedby')).toBe(false);
    expect(cleanup).toHaveBeenCalledOnce();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120);
    });
    expect(tooltip()).toBeNull();
  });
  it('uses the supplied Checkbox help rather than replacing it with the disabled message', async () => {
    await render(
      createElement(Checkbox, {
        id: 'setting',
        isChecked: false,
        checkedStateUpdateFunction: () => {},
        labelContent: 'Setting',
        tooltipLabel: 'Specific help',
        isDisabled: true
      })
    );
    const label = container.querySelector('label')!;
    expect(label.getAttribute('data-norax-tooltip')).toBe('Specific help');
    expect(label.hasAttribute('title')).toBe(false);
    expect(container.querySelector('input')?.disabled).toBe(true);
    await act(async () => {
      pointer(label, 'pointerover');
      await vi.advanceTimersByTimeAsync(350);
    });
    expect(tooltip()?.textContent).toBe('Specific help');
  });
  it('keeps dialog tooltips out of the inert app and follows dynamic palette changes', async () => {
    container.style.setProperty('--dark-background-color-2', '220 20% 25%');
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.innerHTML = '<button data-norax-tooltip="Dialog action">Action</button>';
    document.body.append(dialog);
    await render(createElement('div', { className: 'App' }));
    container.setAttribute('inert', '');
    await focus(dialog.querySelector('button')!);
    expect(tooltip()?.parentElement).toBe(dialog);
    expect(tooltip()?.closest('[inert]')).toBeNull();
    expect(tooltip()?.style.getPropertyValue('--dark-background-color-2')).toBe('220 20% 25%');
    await act(async () => {
      container.style.setProperty('--dark-background-color-2', '160 40% 18%');
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(tooltip()?.style.getPropertyValue('--dark-background-color-2')).toBe('160 40% 18%');
    await act(async () => {
      container.style.removeProperty('--dark-background-color-2');
      container.querySelector('.App')!.classList.add('reduced-motion');
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(tooltip()?.style.getPropertyValue('--dark-background-color-2')).toBe('');
    expect(tooltip()?.style.transitionDuration).toBe('0ms');
    container.removeAttribute('inert');
    dialog.remove();
  });
});
