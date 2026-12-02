import React, { useEffect, useRef } from 'react';
import { PresentationSectionTheme } from '../utils/presentationLogic';
import {
  computeTheaterBeamWidth,
  getEffectKindForTheme,
  stepAtmosphereParticleInPlace,
  wrapParallaxCoord,
} from '../utils/slideAtmosphere';
import {
  ParticleAlphaBucket,
  getOrBakeSlideAtmosphereCache,
} from '../utils/slideAtmosphereCache';

interface SlideAtmosphereCanvasProps {
  theme: PresentationSectionTheme;
  isActive: boolean;
  slideOffset: number;
  verticalOffset?: number;
  overlayMode?: 'full' | 'rain-crt-only';
  suppressOverlayParticles?: boolean;
  dragOffsetRef?: React.MutableRefObject<{ x: number; y: number }>;
}

const FRAME_INTERVAL_MS = 33; // ~30 fps target cadence with dt-compensated physics
const TWO_PI = Math.PI * 2;

export const SlideAtmosphereCanvas: React.FC<SlideAtmosphereCanvasProps> = ({
  theme,
  isActive,
  slideOffset,
  verticalOffset = 0,
  overlayMode = 'full',
  suppressOverlayParticles = false,
  dragOffsetRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tickRef = useRef<number>(0);
  const prevThemeRef = useRef<PresentationSectionTheme | null>(null);
  const fadeStartMsRef = useRef<number>(0);
  const baseSlideOffsetRef = useRef<number>(slideOffset);
  const currentCameraOffsetRef = useRef<number>(slideOffset);
  const baseVerticalOffsetRef = useRef<number>(verticalOffset);
  const currentVerticalOffsetRef = useRef<number>(verticalOffset);
  const suppressOverlayRef = useRef<boolean>(suppressOverlayParticles);

  baseSlideOffsetRef.current = slideOffset;
  baseVerticalOffsetRef.current = verticalOffset;
  suppressOverlayRef.current = suppressOverlayParticles;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const kind = getEffectKindForTheme(theme);
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let lastDrawMs = 0;

    const getTargetOffsets = () => {
      const dragX = dragOffsetRef?.current.x ?? 0;
      const dragY = dragOffsetRef?.current.y ?? 0;
      return {
        x: baseSlideOffsetRef.current - dragX / Math.max(1, width),
        y: baseVerticalOffsetRef.current - dragY / Math.max(1, height),
      };
    };

    const setup = (resetPhase = false) => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      // 1:1 CSS pixel buffer cuts Bay Trail / low-end GPU fill-rate by up to 2.25x
      // while DOM typography & photos remain full native DPI.
      // Only resize the backing store when viewport dimensions actually change so
      // theme switches never destroy and reallocate the full-screen GPU texture.
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      getOrBakeSlideAtmosphereCache(width, height);
      if (resetPhase) {
        tickRef.current = 0;
      }
    };

    const drawRainBuckets = (
      buckets: ParticleAlphaBucket[],
      strokePrefix: string,
      t: number,
      dtScale: number,
      advance: boolean,
      cameraPx: number,
      cameraPy: number
    ) => {
      ctx.lineWidth = 1.3;
      for (let b = 0; b < buckets.length; b++) {
        const bucket = buckets[b];
        const list = bucket.particles;
        ctx.strokeStyle = `${strokePrefix}${bucket.alpha})`;
        ctx.beginPath();
        for (let i = 0; i < list.length; i++) {
          const p = advance
            ? stepAtmosphereParticleInPlace(list[i], 'hologram-rain', width, height, t, dtScale)
            : list[i];
          const drawX = wrapParallaxCoord(p.x, cameraPx, width, 24);
          const drawY = wrapParallaxCoord(p.y, cameraPy, height, 24);
          ctx.moveTo(drawX, drawY);
          ctx.lineTo(drawX + p.vx * 1.8, drawY + p.length);
        }
        ctx.stroke();
      }
    };

    const drawCircleBuckets = (
      buckets: ParticleAlphaBucket[],
      fillPrefix: string,
      effectKind: 'forest-spores' | 'theater-beam-embers' | 'ivory-sunlight',
      t: number,
      dtScale: number,
      advance: boolean,
      cameraPx: number
    ) => {
      for (let b = 0; b < buckets.length; b++) {
        const bucket = buckets[b];
        const list = bucket.particles;
        ctx.fillStyle = `${fillPrefix}${bucket.alpha})`;
        ctx.beginPath();
        for (let i = 0; i < list.length; i++) {
          const p = advance
            ? stepAtmosphereParticleInPlace(list[i], effectKind, width, height, t, dtScale)
            : list[i];
          const drawX = wrapParallaxCoord(p.x, cameraPx, width, 24);
          ctx.moveTo(drawX + p.size, p.y);
          ctx.arc(drawX, p.y, p.size, 0, TWO_PI);
        }
        ctx.fill();
      }
    };

    const draw = (advance: boolean, nowMs: number, dtSec: number) => {
      ctx.clearRect(0, 0, width, height);
      const t = tickRef.current;
      // Scale steps relative to baseline 30fps cadence so particle speed never slows down on slow GPUs
      const dtScale = advance ? Math.min(2.5, Math.max(0.25, dtSec * 30)) : 0;
      const cache = getOrBakeSlideAtmosphereCache(width, height);
      const target = getTargetOffsets();

      if (prefersReducedMotion) {
        currentCameraOffsetRef.current = target.x;
        currentVerticalOffsetRef.current = target.y;
      } else if (advance) {
        const diffX = target.x - currentCameraOffsetRef.current;
        if (Math.abs(diffX) < 0.0005) {
          currentCameraOffsetRef.current = target.x;
        } else {
          const blendX = 1 - Math.exp(-dtSec * 6.8);
          currentCameraOffsetRef.current += diffX * blendX;
        }

        const diffY = target.y - currentVerticalOffsetRef.current;
        if (Math.abs(diffY) < 0.0005) {
          currentVerticalOffsetRef.current = target.y;
        } else {
          const blendY = 1 - Math.exp(-dtSec * 6.8);
          currentVerticalOffsetRef.current += diffY * blendY;
        }
      }

      const cameraPx = currentCameraOffsetRef.current * width * 0.65;
      const cameraPy = currentVerticalOffsetRef.current * height * 0.55;

      const glowCenterX =
        width * (0.5 + Math.sin(currentCameraOffsetRef.current * Math.PI * 0.85) * 0.22);
      const glowCenterY =
        height *
        (0.36 +
          Math.cos(currentCameraOffsetRef.current * Math.PI * 0.85) * 0.1 +
          Math.sin(currentVerticalOffsetRef.current * Math.PI * 0.55) * 0.12);

      const bloomAlpha =
        prefersReducedMotion || !isActive || fadeStartMsRef.current === 0
          ? 1
          : Math.min(1, Math.max(0, (nowMs - fadeStartMsRef.current) / 1150));
      const easedBloom = 1 - Math.pow(1 - bloomAlpha, 3);

      ctx.save();
      ctx.globalAlpha = easedBloom;

      if (overlayMode === 'rain-crt-only') {
        const sweepY = ((t * 1.9) % (height + 220)) - 110;
        ctx.drawImage(cache.sweepStripCanvas, 0, sweepY - 85, width, 170);

        drawRainBuckets(
          cache.particleBuckets['hologram-rain'],
          'rgba(236, 224, 255, ',
          t,
          dtScale,
          advance,
          cameraPx,
          cameraPy
        );

        ctx.restore();
        if (advance) {
          tickRef.current += dtScale;
        }
        return;
      }

      if (kind === 'forest-spores') {
        const sprite = cache.spotlights['forest-spores'];
        if (sprite) {
          ctx.drawImage(
            sprite.canvas,
            glowCenterX - sprite.displayWidth * sprite.centerRatioX,
            glowCenterY - sprite.displayHeight * sprite.centerRatioY,
            sprite.displayWidth,
            sprite.displayHeight
          );
        }
        drawCircleBuckets(
          cache.particleBuckets['forest-spores'],
          'rgba(216, 245, 224, ',
          'forest-spores',
          t,
          dtScale,
          advance,
          cameraPx
        );
      } else if (kind === 'drafting-dust') {
        const sprite = cache.spotlights['drafting-dust'];
        if (sprite) {
          ctx.drawImage(
            sprite.canvas,
            glowCenterX + width * 0.12 - sprite.displayWidth * sprite.centerRatioX,
            glowCenterY - height * 0.08 - sprite.displayHeight * sprite.centerRatioY,
            sprite.displayWidth,
            sprite.displayHeight
          );
        }

        // Draw crisp 1px vertical drafting grid lines directly (avoids full-screen transparent blit)
        const step = cache.draftingGridStep;
        const driftX = (((t * 0.22 - cameraPx * 0.85) % step) + step) % step;
        ctx.strokeStyle = 'rgba(20, 8, 2, 0.075)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = driftX - step; x <= width + step; x += step) {
          const px = Math.round(x) + 0.5;
          ctx.moveTo(px, 0);
          ctx.lineTo(px, height);
        }
        ctx.stroke();

        const buckets = cache.particleBuckets['drafting-dust'];
        for (let b = 0; b < buckets.length; b++) {
          const bucket = buckets[b];
          const list = bucket.particles;
          ctx.fillStyle = `rgba(20, 8, 2, ${(bucket.alpha * 0.85).toFixed(3)})`;
          for (let i = 0; i < list.length; i++) {
            const p = advance
              ? stepAtmosphereParticleInPlace(list[i], 'drafting-dust', width, height, t, dtScale)
              : list[i];
            const drawX = wrapParallaxCoord(p.x, cameraPx, width, 24);
            const sz = p.size * 1.4;
            ctx.fillRect(drawX, p.y, sz, sz);
          }
        }
      } else if (kind === 'theater-beam-embers') {
        const flicker = 0.085 + Math.sin(t * 0.14) * 0.015;
        const beamWidth = computeTheaterBeamWidth(currentCameraOffsetRef.current, width);
        ctx.save();
        ctx.globalAlpha = easedBloom * (flicker / 0.1);
        ctx.drawImage(cache.theaterBeamCanvas, 0, 0, beamWidth, height);
        ctx.restore();

        drawCircleBuckets(
          cache.particleBuckets['theater-beam-embers'],
          'rgba(255, 226, 205, ',
          'theater-beam-embers',
          t,
          dtScale,
          advance,
          cameraPx
        );
      } else if (kind === 'ivory-sunlight') {
        const sprite = cache.spotlights['ivory-sunlight'];
        if (sprite) {
          ctx.drawImage(
            sprite.canvas,
            glowCenterX - sprite.displayWidth * sprite.centerRatioX,
            glowCenterY - sprite.displayHeight * sprite.centerRatioY,
            sprite.displayWidth,
            sprite.displayHeight
          );
        }
        drawCircleBuckets(
          cache.particleBuckets['ivory-sunlight'],
          'rgba(75, 68, 59, ',
          'ivory-sunlight',
          t,
          dtScale,
          advance,
          cameraPx
        );
      } else if (kind === 'hologram-rain') {
        const sprite = cache.spotlights['hologram-rain'];
        if (sprite) {
          ctx.drawImage(
            sprite.canvas,
            glowCenterX - sprite.displayWidth * sprite.centerRatioX,
            glowCenterY - sprite.displayHeight * sprite.centerRatioY,
            sprite.displayWidth,
            sprite.displayHeight
          );
        }

        if (!suppressOverlayRef.current) {
          const sweepY = ((t * 1.9) % (height + 220)) - 110;
          ctx.drawImage(cache.sweepStripCanvas, 0, sweepY - 85, width, 170);

          drawRainBuckets(
            cache.particleBuckets['hologram-rain'],
            'rgba(232, 204, 255, ',
            t,
            dtScale,
            advance,
            cameraPx,
            cameraPy
          );
        }
      }

      ctx.restore();

      if (advance) {
        tickRef.current += dtScale;
      }
    };

    const themeChanged = prevThemeRef.current !== theme;
    const initOffsets = getTargetOffsets();
    if (themeChanged || canvas.width === 0) {
      prevThemeRef.current = theme;
      currentCameraOffsetRef.current = initOffsets.x;
      currentVerticalOffsetRef.current = initOffsets.y;
      setup(true);
      fadeStartMsRef.current = isActive ? performance.now() : 0;
    } else if (isActive && fadeStartMsRef.current === 0) {
      currentCameraOffsetRef.current = initOffsets.x;
      currentVerticalOffsetRef.current = initOffsets.y;
      fadeStartMsRef.current = performance.now();
    } else if (!isActive) {
      fadeStartMsRef.current = 0;
    }

    const startNow = performance.now();
    lastDrawMs = startNow;
    draw(false, startNow, 0);

    if (!isActive || prefersReducedMotion) {
      return;
    }

    const handleResize = () => setup(false);

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const elapsedMs = now - lastDrawMs;
      if (elapsedMs >= FRAME_INTERVAL_MS) {
        lastDrawMs = now;
        draw(true, now, Math.min(0.1, elapsedMs / 1000));
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && isActive && rafId === 0) {
        lastDrawMs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }
    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [theme, isActive, overlayMode, dragOffsetRef]);

  const showStaticScanlines =
    isActive &&
    (overlayMode === 'rain-crt-only' ||
      (theme === 'magenta' && !suppressOverlayParticles));

  return (
    <div
      aria-hidden="true"
      style={{
        transition: isActive
          ? 'opacity 900ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'opacity 500ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`absolute inset-0 w-full h-full pointer-events-none select-none ${
        overlayMode === 'rain-crt-only' ? 'z-20' : 'z-0'
      } ${isActive ? 'opacity-100' : 'opacity-0'}`}
    >
      <canvas
        ref={canvasRef}
        data-testid={
          overlayMode === 'rain-crt-only'
            ? `slide-atmosphere-crt-overlay-${theme}`
            : `slide-atmosphere-${theme}`
        }
        data-active={isActive ? 'true' : 'false'}
        data-theme={theme}
        className="w-full h-full block pointer-events-none select-none"
      />
      {showStaticScanlines && (
        <div
          aria-hidden="true"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(232, 204, 255, 0.022) 0px, rgba(232, 204, 255, 0.022) 1px, transparent 1px, transparent 6px)',
          }}
          className="absolute inset-0 pointer-events-none select-none"
        />
      )}
    </div>
  );
};
