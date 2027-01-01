/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { type MouseEvent as ReactMouseEvent, memo, useEffect, useRef } from 'react';

import DefaultImage from '../assets/images/webp/song_cover_default.webp';
import { canAnimateImageLoad } from '../utils/imageMotion';
import log from '../utils/log';
import { tooltipProps } from '../utils/tooltip';

// Only fade an image in on its first appearance when loading takes longer than this threshold.
// Cached/fast images appear immediately, and replacing an already visible image keeps showing the
// old bitmap until the new one is ready (no fade-out/fade-in flicker).
const FADE_IN_THRESHOLD_MS = 120;
const FADE_IN_DURATION_MS = 160;

interface ImgProperties {
  width: number;
  height: number;
  quality: string;
}

type ImgProps = {
  src?: string;
  fallbackSrc?: string;
  alt?: string;
  noFallbacks?: boolean;
  className?: string;
  onClick?: (_e: ReactMouseEvent<HTMLImageElement, MouseEvent>) => void;
  loading?: 'eager' | 'lazy';
  onContextMenu?: (_e: ReactMouseEvent<HTMLImageElement, MouseEvent>) => void;
  showImgPropsOnTooltip?: boolean;
  tabIndex?: number;
  showAltAsTooltipLabel?: boolean;
  draggable?: boolean;
  enableImgFadeIns?: boolean;
};

const Img = memo((props: ImgProps) => {
  const {
    src,
    alt = '',
    className = '',
    fallbackSrc = DefaultImage,
    noFallbacks = false,
    onClick = () => true,
    loading = 'eager',
    onContextMenu,
    showImgPropsOnTooltip = false,
    tabIndex = -1,
    showAltAsTooltipLabel = false,
    draggable = false,
    enableImgFadeIns = true
  } = props;

  const resolvedSrc = src || fallbackSrc;
  const imgRef = useRef<HTMLImageElement>(null);
  const imgPropsRef = useRef<ImgProperties>(null);
  const errorCountRef = useRef(0);
  const isLoadedRef = useRef(false);
  const hasDisplayedImageRef = useRef(false);
  const loadStartTimeRef = useRef(typeof performance === 'undefined' ? 0 : performance.now());
  const fadeInAnimationRef = useRef<Animation | null>(null);

  useEffect(() => {
    errorCountRef.current = 0;
    isLoadedRef.current = false;
    loadStartTimeRef.current = performance.now();
    fadeInAnimationRef.current?.cancel();
    fadeInAnimationRef.current = null;

    const img = imgRef.current;
    if (img && img.getAttribute('src') === resolvedSrc && img.complete && img.naturalWidth > 0) {
      isLoadedRef.current = true;
      hasDisplayedImageRef.current = true;
    }

    return () => {
      fadeInAnimationRef.current?.cancel();
      fadeInAnimationRef.current = null;
    };
  }, [resolvedSrc]);

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      ref={imgRef}
      className={`relative outline-offset-4 focus-visible:!outline ${className}`}
      draggable={draggable}
      onError={(e) => {
        if (errorCountRef.current < 3) {
          errorCountRef.current += 1;
          if (!noFallbacks && e.currentTarget.src !== fallbackSrc)
            e.currentTarget.src = fallbackSrc;
          else e.currentTarget.src = DefaultImage;
        } else {
          log(
            'maximum img fetch error count reached.',
            { src, fallbackSrc, props: imgPropsRef.current },
            'WARN'
          );
          e.currentTarget.src = DefaultImage;
        }
      }}
      onClick={onClick}
      {...tooltipProps(
        showImgPropsOnTooltip && imgPropsRef.current
          ? `Quality : ${imgPropsRef.current.quality}\nImage width : ${imgPropsRef.current?.width}px\nImage height : ${imgPropsRef.current?.height}px`
          : showAltAsTooltipLabel
            ? alt
            : undefined
      )}
      loading={loading}
      decoding="async"
      onContextMenu={onContextMenu}
      onLoad={(e) => {
        fadeInAnimationRef.current?.cancel();
        fadeInAnimationRef.current = null;

        const targetImg = e.currentTarget;
        const loadDuration = performance.now() - loadStartTimeRef.current;
        const isFirstDisplay = !hasDisplayedImageRef.current;
        const shouldFadeIn =
          enableImgFadeIns &&
          isFirstDisplay &&
          isLoadedRef.current === false &&
          loadDuration > FADE_IN_THRESHOLD_MS &&
          canAnimateImageLoad() &&
          typeof targetImg.animate === 'function';

        isLoadedRef.current = true;
        hasDisplayedImageRef.current = true;
        errorCountRef.current = 0;

        if (shouldFadeIn) {
          const animation = targetImg.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: FADE_IN_DURATION_MS,
            easing: 'ease-out'
          });
          fadeInAnimationRef.current = animation;
          animation.onfinish = () => {
            if (fadeInAnimationRef.current === animation) {
              fadeInAnimationRef.current = null;
            }
          };
        }

        if (showImgPropsOnTooltip) {
          const tooltipImg = new Image();
          tooltipImg.onload = () => {
            if (imgRef.current !== targetImg || targetImg.src !== tooltipImg.src) return;
            const width = tooltipImg?.width;
            const height = tooltipImg?.height;
            const imgProp: ImgProperties = {
              width,
              height,
              quality:
                width >= 1000 || height >= 1000
                  ? 'HIGH QUALITY'
                  : width >= 500 || height >= 500
                    ? 'MEDIUM QUALITY'
                    : 'LOW QUALITY'
            };
            imgPropsRef.current = imgProp;
            if (imgRef.current !== null && 'dataset' in imgRef.current) {
              const { dataset } = imgRef.current;
              dataset.width = imgProp.width.toString();
              dataset.height = imgProp.height.toString();
              dataset.quality = imgProp.quality;
              imgRef.current.setAttribute(
                'data-norax-tooltip',
                `Quality : ${imgProp.quality}\nImage width : ${width}px\nImage height : ${height}px`
              );
            }
          };
          tooltipImg.src = targetImg.src;
        }
      }}
      tabIndex={tabIndex}
    />
  );
});

Img.displayName = 'Img';
export default Img;
