// @vitest-environment happy-dom
import { createTooltipController, TOOLTIP_ATTRIBUTE, tooltipProps } from '@renderer/utils/tooltip';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('delegated tooltip interactions', () => {
  let controller: ReturnType<typeof createTooltipController>;
  let target: HTMLButtonElement;
  let overlay: HTMLDivElement;
  const changed = vi.fn();
  const point = (element: Element, type: string, extra: PointerEventInit = {}) =>
    element.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerType: 'mouse', ...extra })
    );
  beforeEach(() => {
    vi.useFakeTimers();
    changed.mockClear();
    document.body.innerHTML =
      '<button data-norax-tooltip="Explanation"><span>Help</span></button><div id="floating"></div>';
    target = document.querySelector('button')!;
    overlay = document.querySelector('#floating')!;
    controller = createTooltipController(document, 'tooltip', () => overlay, changed);
  });
  afterEach(() => {
    controller.destroy();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });
  function hover() {
    point(target, 'pointerover');
    vi.advanceTimersByTime(350);
  }
  it('waits 350 ms on hover and never uses the native title', () => {
    point(target, 'pointerover');
    vi.advanceTimersByTime(349);
    expect(changed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(changed).toHaveBeenLastCalledWith({ element: target, content: 'Explanation' });
    expect(target.getAttribute('aria-describedby')).toBe('tooltip');
    expect(target.hasAttribute('title')).toBe(false);
  });
  it('cancels delayed hover when the pointer leaves', () => {
    point(target, 'pointerover');
    point(target, 'pointerout');
    vi.advanceTimersByTime(1000);
    expect(changed).not.toHaveBeenCalled();
  });
  it('does not reset the delay while traversing children of one trigger', () => {
    point(target, 'pointerover');
    vi.advanceTimersByTime(300);
    point(target.firstElementChild!, 'pointerover', { relatedTarget: target });
    vi.advanceTimersByTime(50);
    expect(changed).toHaveBeenCalledOnce();
  });
  it('opens immediately for keyboard focus, stays focused and closes on blur', () => {
    target.focus();
    expect(changed).toHaveBeenLastCalledWith({ element: target, content: 'Explanation' });
    expect(document.activeElement).toBe(target);
    target.blur();
    expect(changed).toHaveBeenLastCalledWith(null);
  });
  it('preserves and restores existing descriptions', () => {
    target.setAttribute('aria-describedby', 'validation existing');
    target.focus();
    expect(target.getAttribute('aria-describedby')).toBe('validation existing tooltip');
    target.setAttribute('aria-describedby', 'validation existing tooltip newer');
    controller.close();
    expect(target.getAttribute('aria-describedby')).toBe('validation existing newer');
  });
  it('dismisses on Escape without executing another shortcut or moving focus', () => {
    target.focus();
    const shortcut = vi.fn();
    document.addEventListener('keydown', shortcut);
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(shortcut).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(target);
    expect(changed).toHaveBeenLastCalledWith(null);
    document.removeEventListener('keydown', shortcut);
  });
  it('allows movement across the gap and into the tooltip', () => {
    target.getBoundingClientRect = () => new DOMRect(40, 80, 30, 20);
    overlay.getBoundingClientRect = () => new DOMRect(20, 40, 100, 32);
    hover();
    point(target, 'pointerout');
    point(document.body, 'pointermove', { clientX: 55, clientY: 75 });
    vi.advanceTimersByTime(500);
    expect(changed).not.toHaveBeenLastCalledWith(null);
    point(overlay, 'pointerover');
    vi.advanceTimersByTime(500);
    expect(changed).not.toHaveBeenLastCalledWith(null);
    point(overlay, 'pointerout');
    point(document.body, 'pointermove', { clientX: 300, clientY: 300 });
    expect(changed).toHaveBeenLastCalledWith(null);
  });
  it('never displays an older trigger after moving to a second one', () => {
    const other = document.createElement('button');
    other.setAttribute(TOOLTIP_ATTRIBUTE, 'Second');
    document.body.append(other);
    point(target, 'pointerover');
    vi.advanceTimersByTime(300);
    point(other, 'pointerover');
    vi.advanceTimersByTime(350);
    expect(changed).toHaveBeenCalledExactlyOnceWith({ element: other, content: 'Second' });
  });
  it('dismisses and cancels pending tooltips on scroll or navigation', () => {
    point(target, 'pointerover');
    document.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(500);
    expect(changed).not.toHaveBeenCalled();
    target.focus();
    controller.close();
    expect(changed).toHaveBeenLastCalledWith(null);
  });
  it('supports touch toggle on help without blocking normal button activation', () => {
    target.setAttribute('data-tooltip-touch', 'true');
    const click = vi.fn();
    target.addEventListener('click', click);
    point(target, 'pointerover', { pointerType: 'touch' });
    vi.advanceTimersByTime(500);
    expect(changed).not.toHaveBeenCalled();
    point(target, 'pointerdown', { pointerType: 'touch' });
    target.click();
    expect(click).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenLastCalledWith({ element: target, content: 'Explanation' });
    point(target, 'pointerdown', { pointerType: 'touch' });
    expect(changed).toHaveBeenLastCalledWith(null);
    point(target, 'pointerdown', { pointerType: 'touch' });
    point(document.body, 'pointerdown', { pointerType: 'touch' });
    expect(changed).toHaveBeenLastCalledWith(null);
  });
  it('does not show a focus tooltip on an ordinary mouse click', () => {
    point(target, 'pointerdown');
    target.focus();
    expect(changed).not.toHaveBeenCalled();
  });
  it('closes on trigger unmount and cancels delayed virtualized rows', async () => {
    hover();
    target.remove();
    await vi.advanceTimersByTimeAsync(1);
    expect(changed).toHaveBeenLastCalledWith(null);
    changed.mockClear();
    document.body.append(target);
    point(target, 'pointerover');
    target.remove();
    await vi.advanceTimersByTimeAsync(500);
    expect(changed).not.toHaveBeenCalled();
  });
  it('updates the active text when translation/state changes', async () => {
    hover();
    target.setAttribute(TOOLTIP_ATTRIBUTE, 'Updated');
    await vi.advanceTimersByTimeAsync(1);
    expect(changed).toHaveBeenLastCalledWith({ element: target, content: 'Updated' });
  });
  it('cleans up listeners, timers and accessibility on destruction', () => {
    hover();
    controller.destroy();
    changed.mockClear();
    point(target, 'pointerover');
    target.focus();
    vi.advanceTimersByTime(1000);
    expect(changed).not.toHaveBeenCalled();
    expect(target.hasAttribute('aria-describedby')).toBe(false);
  });
  it('only declares lightweight data on inactive triggers', () => {
    expect(tooltipProps('Help')).toEqual({ 'data-norax-tooltip': 'Help' });
    expect(tooltipProps('')).toEqual({ 'data-norax-tooltip': undefined });
  });
});
