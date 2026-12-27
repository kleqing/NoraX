import { useCallback, useEffect, useRef, useState } from 'react';

import DefaultImage from '../assets/images/webp/song_cover_default.webp';
import { canAnimateImageLoad } from '../utils/imageMotion';

type BackgroundLayer = { id: number; src: string };

const CROSSFADE_DURATION_MS = 400;
const CLEANUP_MARGIN_MS = 50;
const MAX_LAYERS = 4;

function BackgroundArtworkLayer({
  layer,
  onLoaded
}: {
  layer: BackgroundLayer;
  onLoaded: (_id: number) => void;
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const shouldAnimate = canAnimateImageLoad();

  return (
    <img
      src={layer.src}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading="eager"
      decoding="async"
      className={`pointer-events-none absolute top-0 left-0 w-full blur-[1.5rem]! brightness-[.75]! dark:brightness-[.5]! ${
        shouldAnimate ? 'transition-opacity duration-[400ms] ease-out' : 'transition-none'
      } ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
      onLoad={() => {
        setIsLoaded(true);
        onLoaded(layer.id);
      }}
      onError={(e) => {
        const img = e.currentTarget;
        if (img.getAttribute('src') !== DefaultImage) img.src = DefaultImage;
      }}
    />
  );
}

export function BodyBackgroundImage({ src }: { src?: string }) {
  const [layers, setLayers] = useState<BackgroundLayer[]>(() => (src ? [{ id: 0, src }] : []));
  const nextLayerIdRef = useRef(1);
  const cleanupTimersRef = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const clearCleanupTimers = useCallback(() => {
    cleanupTimersRef.current.forEach((timer) => clearTimeout(timer));
    cleanupTimersRef.current.clear();
  }, []);

  useEffect(() => {
    if (!src) {
      clearCleanupTimers();
      setLayers([]);
      return;
    }

    setLayers((prev) => {
      if (prev.at(-1)?.src === src) return prev;

      return [...prev.slice(-(MAX_LAYERS - 1)), { id: nextLayerIdRef.current++, src }];
    });
  }, [src, clearCleanupTimers]);

  useEffect(() => clearCleanupTimers, [clearCleanupTimers]);

  const handleLayerLoaded = useCallback((id: number) => {
    const removeOlderLayers = () => {
      setLayers((prev) => prev.filter((layer) => layer.id >= id));
    };

    if (!canAnimateImageLoad()) {
      removeOlderLayers();
      return;
    }

    const existingTimer = cleanupTimersRef.current.get(id);
    if (existingTimer) clearTimeout(existingTimer);

    const timer = setTimeout(() => {
      cleanupTimersRef.current.delete(id);
      removeOlderLayers();
    }, CROSSFADE_DURATION_MS + CLEANUP_MARGIN_MS);
    cleanupTimersRef.current.set(id, timer);
  }, []);

  if (!src || layers.length === 0) return null;

  return (
    <div className="body-background-image-container bg-dark-background-color-1! absolute h-full w-full overflow-hidden bg-center">
      {layers.map((layer) => (
        <BackgroundArtworkLayer key={layer.id} layer={layer} onLoaded={handleLayerLoaded} />
      ))}
    </div>
  );
}
