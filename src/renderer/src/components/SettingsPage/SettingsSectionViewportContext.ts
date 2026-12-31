import { createContext } from 'react';

// Controls are rendered on page entry. Only expensive data work (Storage metrics)
// waits for proximity to the viewport.
export const SettingsSectionViewportContext = createContext(true);
