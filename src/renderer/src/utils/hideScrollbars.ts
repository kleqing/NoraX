export const HIDE_SCROLLBARS_CLASS = 'hide-scrollbars';

export const applyHideScrollbarsToDocument = (hideScrollbars: boolean): void => {
  if (typeof document === 'undefined') return;

  document.documentElement.classList.toggle(HIDE_SCROLLBARS_CLASS, hideScrollbars);
};
