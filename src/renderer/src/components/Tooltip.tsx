import { autoUpdate, computePosition } from '@floating-ui/dom';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import {
  createTooltipController,
  TOOLTIP_FADE_DURATION,
  tooltipProps,
  type TooltipTarget
} from '../utils/tooltip';
import { tooltipPositionOptions } from '../utils/tooltipPosition';

/** A focusable, named help trigger; tooltip content is always non-interactive text. */
export function HelpTooltip({ content }: { content: string }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      {...tooltipProps(content)}
      data-tooltip-touch="true"
      aria-label={t('common.help')}
      className="text-font-color-highlight dark:text-dark-font-color-highlight ml-4 inline-flex shrink-0 cursor-help items-center justify-center rounded-full p-1 outline-offset-2 focus-visible:outline-2"
    >
      <span className="material-icons-round-outlined text-2xl" aria-hidden="true">
        help
      </span>
    </button>
  );
}

/** One overlay; dialogs keep it inside their modal boundary and receive the root palette. */
export function TooltipProvider({
  children,
  subscribeToNavigation
}: {
  children: ReactNode;
  subscribeToNavigation?: (close: () => void) => () => void;
}) {
  const id = useId();
  const floating = useRef<HTMLDivElement>(null);
  const [presentation, setPresentation] = useState<(TooltipTarget & { open: boolean }) | null>(
    null
  );

  useLayoutEffect(() => {
    let retirement: ReturnType<typeof setTimeout> | undefined;
    const controller = createTooltipController(
      document,
      id,
      () => floating.current,
      (target) => {
        clearTimeout(retirement);
        if (target) setPresentation({ ...target, open: true });
        else {
          setPresentation((previous) => (previous ? { ...previous, open: false } : null));
          const reduced =
            window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
            Boolean(document.querySelector('.reduced-motion'));
          retirement = setTimeout(() => setPresentation(null), reduced ? 0 : TOOLTIP_FADE_DURATION);
        }
      }
    );
    const unsubscribe = subscribeToNavigation?.(controller.close);
    return () => {
      unsubscribe?.();
      controller.destroy();
      clearTimeout(retirement);
    };
  }, [id, subscribeToNavigation]);

  const element = presentation?.element;
  const content = presentation?.content;
  const open = presentation?.open;
  const themeRoot = typeof document === 'undefined' ? null : document.getElementById('root');
  const portalRoot = element?.closest<HTMLElement>('[role="dialog"]') ?? themeRoot;
  useLayoutEffect(() => {
    const tooltip = floating.current;
    if (!tooltip || !themeRoot || portalRoot === themeRoot) return;
    // Headless UI makes #root inert while its body portal is open. Put the tooltip
    // beside the dialog panel (outside its clipped/animated content), preserving
    // custom properties instead of dropping the dynamic palette at the boundary.
    let copied: string[] = [];
    const sync = () => {
      for (const key of copied) tooltip.style.removeProperty(key);
      copied = Array.from(themeRoot.style).filter((key) => key.startsWith('--'));
      for (const key of copied) {
        tooltip.style.setProperty(key, themeRoot.style.getPropertyValue(key));
      }
      tooltip.style.transitionDuration = document.querySelector('.reduced-motion') ? '0ms' : '';
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(themeRoot, { attributes: true, attributeFilter: ['style'] });
    const app = themeRoot.querySelector('.App, .mini-player');
    if (app) observer.observe(app, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [themeRoot, portalRoot, element]);
  useLayoutEffect(() => {
    const tooltip = floating.current;
    if (!element || !tooltip || !open) return;
    let disposed = false;
    let sequence = 0;
    tooltip.dataset.positioned = 'false';
    const update = async () => {
      const request = ++sequence;
      const result = await computePosition(element, tooltip, tooltipPositionOptions());
      if (disposed || request !== sequence) return;
      Object.assign(tooltip.style, { left: `${result.x}px`, top: `${result.y}px` });
      tooltip.dataset.positioned = String(!result.middlewareData.hide?.referenceHidden);
    };
    const cleanup = autoUpdate(element, tooltip, () => void update());
    return () => {
      disposed = true;
      cleanup();
    };
  }, [element, content, open, portalRoot]);

  return (
    <>
      {children}
      {presentation &&
        portalRoot &&
        createPortal(
          <div
            ref={floating}
            id={id}
            role="tooltip"
            aria-hidden={!presentation.open}
            data-open={presentation.open}
            className="norax-tooltip border-background-color-3 bg-background-color-1 text-font-color-black dark:border-dark-background-color-3/30 dark:bg-dark-background-color-2 dark:text-font-color-white"
          >
            {presentation.content}
          </div>,
          portalRoot
        )}
    </>
  );
}
