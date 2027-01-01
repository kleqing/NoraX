import { useLayoutEffect, type RefObject } from 'react';

/** Start the same fade-up as Songs after the page's scroll layout is ready. */
export default function usePageEntrance(
  ref: RefObject<HTMLElement | null>,
  ready: boolean,
  enabled = true
) {
  useLayoutEffect(() => {
    const page = ref.current;
    if (
      !page ||
      !ready ||
      !enabled ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    page.style.opacity = '0';
    page.style.transform = 'translateY(2rem)';
    let animation: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      animation = page.animate(
        [
          { opacity: 0, transform: 'translateY(2rem)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 250, easing: 'ease' }
      );
      page.style.removeProperty('opacity');
      page.style.removeProperty('transform');
    });
    return () => {
      cancelAnimationFrame(frame);
      animation?.cancel();
      page.style.removeProperty('opacity');
      page.style.removeProperty('transform');
    };
  }, [ref, ready, enabled]);
}
