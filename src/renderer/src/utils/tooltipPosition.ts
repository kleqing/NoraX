import { flip, hide, offset, shift, size, type ComputePositionConfig } from '@floating-ui/dom';

export function tooltipPositionOptions(): Partial<ComputePositionConfig> {
  return {
    strategy: 'fixed',
    placement: 'top',
    middleware: [
      offset(8),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ availableWidth, availableHeight, elements }) {
          elements.floating.style.maxWidth = `${Math.max(0, Math.min(360, availableWidth))}px`;
          elements.floating.style.maxHeight = `${Math.max(0, availableHeight)}px`;
        }
      }),
      hide()
    ]
  };
}
