export const TOOLTIP_ATTRIBUTE = 'data-norax-tooltip';
export const TOOLTIP_HOVER_DELAY = 350;
export const TOOLTIP_FADE_DURATION = 120;

export function tooltipProps(content?: string) {
  return { 'data-norax-tooltip': content || undefined };
}

export interface TooltipTarget {
  element: HTMLElement;
  content: string;
}

/** One delegated interaction controller, independent of the number of list rows. */
export function createTooltipController(
  doc: Document,
  id: string,
  floating: () => HTMLElement | null,
  onChange: (target: TooltipTarget | null) => void
) {
  let active: HTMLElement | null = null;
  let pending: HTMLElement | null = null;
  let mode: 'hover' | 'focus' | 'touch' = 'hover';
  let keyboard = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let bridging = false;
  let activeContent = '';
  const find = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLElement>(`[${TOOLTIP_ATTRIBUTE}]`) : null;
  const contains = (element: HTMLElement | null, target: EventTarget | null) =>
    target instanceof Node && Boolean(element?.contains(target));
  const observer = new MutationObserver(() => {
    const element = active ?? pending;
    if (!element) return;
    if (!element.isConnected || !element.getAttribute(TOOLTIP_ATTRIBUTE)) close();
    else if (active && element.getAttribute(TOOLTIP_ATTRIBUTE) !== activeContent) {
      activeContent = element.getAttribute(TOOLTIP_ATTRIBUTE)!;
      onChange({ element, content: activeContent });
    }
  });
  function clearTimer() {
    clearTimeout(timer);
    timer = undefined;
  }
  function stopBridge() {
    bridging = false;
    doc.removeEventListener('pointermove', bridge);
  }
  function close() {
    clearTimer();
    stopBridge();
    observer.disconnect();
    pending = null;
    if (active) {
      const descriptions = (active.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter((value) => value && value !== id);
      if (descriptions.length) active.setAttribute('aria-describedby', descriptions.join(' '));
      else active.removeAttribute('aria-describedby');
      active = null;
      onChange(null);
    }
  }
  function show(element: HTMLElement, nextMode: typeof mode, delay = 0) {
    if (!element.getAttribute(TOOLTIP_ATTRIBUTE)) return;
    if (active === element) {
      clearTimer();
      stopBridge();
      if (nextMode !== 'hover') mode = nextMode;
      return;
    }
    close();
    pending = element;
    observer.observe(doc.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [TOOLTIP_ATTRIBUTE]
    });
    const open = () => {
      timer = undefined;
      const content = element.getAttribute(TOOLTIP_ATTRIBUTE);
      if (!element.isConnected || !content) return close();
      pending = null;
      active = element;
      activeContent = content;
      mode = nextMode;
      const descriptions = new Set((element.getAttribute('aria-describedby') ?? '').split(/\s+/));
      descriptions.delete('');
      descriptions.add(id);
      element.setAttribute('aria-describedby', [...descriptions].join(' '));
      onChange({ element, content });
    };
    if (delay) timer = setTimeout(open, delay);
    else open();
  }
  function bridge(event: PointerEvent) {
    if (!active || !floating()) return close();
    const a = active.getBoundingClientRect();
    const b = floating()!.getBoundingClientRect();
    // Keep the short gap traversable, without a document-wide mousemove listener at rest.
    const inside =
      event.clientX >= Math.min(a.left, b.left) - 6 &&
      event.clientX <= Math.max(a.right, b.right) + 6 &&
      event.clientY >= Math.min(a.top, b.top) - 6 &&
      event.clientY <= Math.max(a.bottom, b.bottom) + 6;
    if (inside) clearTimer();
    else close();
  }
  function over(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    if (contains(floating(), event.target)) {
      clearTimer();
      stopBridge();
      return;
    }
    const element = find(event.target);
    if (!element || contains(element, event.relatedTarget)) return;
    show(element, 'hover', TOOLTIP_HOVER_DELAY);
  }
  function out(event: PointerEvent) {
    const element = active ?? pending;
    if (
      !element ||
      contains(element, event.relatedTarget) ||
      contains(floating(), event.relatedTarget)
    )
      return;
    if (mode !== 'hover' && active) return;
    if (pending) return close();
    clearTimer();
    timer = setTimeout(close, TOOLTIP_FADE_DURATION);
    if (!bridging) {
      bridging = true;
      doc.addEventListener('pointermove', bridge);
    }
  }
  function focus(event: FocusEvent) {
    const element = find(event.target);
    if (element && keyboard) show(element, 'focus');
  }
  function blur(event: FocusEvent) {
    if (contains(active, event.target) && !contains(active, event.relatedTarget)) close();
  }
  function key(event: KeyboardEvent) {
    keyboard = true;
    if (event.key === 'Escape' && (active || pending)) {
      close();
      event.preventDefault();
      event.stopPropagation();
    }
  }
  function pointer(event: PointerEvent) {
    keyboard = false;
    const element = find(event.target);
    if (event.pointerType === 'touch' && element?.hasAttribute('data-tooltip-touch')) {
      if (active === element) close();
      else show(element, 'touch');
    } else if (!contains(floating(), event.target)) close();
  }
  function scroll(event: Event) {
    if (!contains(floating(), event.target)) close();
  }
  doc.addEventListener('pointerover', over);
  doc.addEventListener('pointerout', out);
  doc.addEventListener('focusin', focus);
  doc.addEventListener('focusout', blur);
  doc.addEventListener('keydown', key, true);
  doc.addEventListener('pointerdown', pointer, true);
  doc.addEventListener('scroll', scroll, true);
  doc.defaultView?.addEventListener('blur', close);
  return {
    close,
    destroy() {
      close();
      doc.removeEventListener('pointerover', over);
      doc.removeEventListener('pointerout', out);
      doc.removeEventListener('focusin', focus);
      doc.removeEventListener('focusout', blur);
      doc.removeEventListener('keydown', key, true);
      doc.removeEventListener('pointerdown', pointer, true);
      doc.removeEventListener('scroll', scroll, true);
      doc.defaultView?.removeEventListener('blur', close);
    }
  };
}
