import { useEffect, useRef, useState, type ReactNode } from 'react';

import { SettingsSectionViewportContext } from './SettingsSectionViewportContext';

// Render the actual controls from the first commit. Proximity gates expensive
// data work (Storage), never the contents or height of a settings section.
export default function SettingsSection({
  children,
  section
}: {
  children: ReactNode;
  section: string;
}) {
  const container = useRef<HTMLLIElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { root: element.closest('.settings-container'), rootMargin: '600px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <li ref={container} data-settings-section={section} className="flow-root">
      <ul className="list-none">
        <SettingsSectionViewportContext.Provider value={nearViewport}>
          {children}
        </SettingsSectionViewportContext.Provider>
      </ul>
    </li>
  );
}
