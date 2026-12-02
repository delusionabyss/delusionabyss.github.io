import React, { useEffect, useRef } from 'react';
import { PresentationSectionTheme } from '../utils/presentationLogic';
import {
  AtmosphereParticle,
  computeTheaterBeamWidth,
  getEffectKindForTheme,
  stepAtmosphereParticle,
  wrapParallaxCoord,
} from '../utils/slideAtmosphere';
import { getOrBakeSlideAtmosphereCache } from '../utils/slideAtmosphereCache';

interface SlideAtmosphereCanvasProps {
  theme: PresentationSectionTheme;
  isActive: boolean;
  slideOffset: number;
  verticalOffset?: number;
  overlayMode?: 'full' | 'rain-crt-only';
}

const FRAME_INTERVAL_MS = 33; // ~30 fps for silky parallax pans while staying gentle on CPU/RAM

export const SlideAtmosphereCanvas: React.FC<SlideAtmosphereCanvasProps> = ({
  theme,
  isActive,
  slideOffset,
  verticalOffset = 0,
  overlayMode = 'full',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<AtmosphereParticle[]>([]);
  const tickRef = useRef<number>(0);
  const prevThemeRef = useRef<PresentationSectionTheme | null>(null);
  const fadeStartMsRef = useRef<number>(0);
  const targetSlideOffsetRef = useRef<number>(slideOffset);
  const currentCameraOffsetRef = useRef<number>(slideOffset);
  const targetVerticalOffsetRef = useRef<number>(verticalOffset);
  const currentVerticalOffsetRef = useRef<number>(verticalOffset);

  targetSlideOffsetRef.current = slideOffset;
  targetVerticalOffsetRef.current = verticalOffset;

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

    const setup = (resetPhase = false) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cache = getOrBakeSlideAtmosphereCache(width, height);
      particlesRef.current = cache.particlePools[kind];
      if (resetPhase) {
        tickRef.current = 0;
      }
    };

    const draw = (advance: boolean, nowMs: number, dtSec: number) => {
      ctx.clearRect(0, 0, width, height);
      const t = tickRef.current;
      const cache = getOrBakeSlideAtmosphereCache(width, height);

      if (prefersReducedMotion) {
        currentCameraOffsetRef.current = targetSlideOffsetRef.current;
        currentVerticalOffsetRef.current = targetVerticalOffsetRef.current;
      } else if (advance) {
        const diffX = targetSlideOffsetRef.current - currentCameraOffsetRef.current;
        if (Math.abs(diffX) < 0.0005) {
          currentCameraOffsetRef.current = targetSlideOffsetRef.current;
        } else {
          const blendX = 1 - Math.exp(-dtSec * 6.8);
          currentCameraOffsetRef.current += diffX * blendX;
        }

        const diffY = targetVerticalOffsetRef.current - currentVerticalOffsetRef.current;
        if (Math.abs(diffY) < 0.0005) {
          currentVerticalOffsetRef.current = targetVerticalOffsetRef.current;
        } else {
          const blendY = 1 - Math.exp(-dtSec * 6.8);
          currentVerticalOffsetRef.current += diffY * blendY;
        }
      }

      const cameraPx = currentCameraOffsetRef.current * width * 0.65;
      const cameraPy = currentVerticalOffsetRef.current * height * 0.55;

      // Distinct ambient lighting pocket shift between consecutive slides in the same section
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
        ctx.drawImage(cache.scanlineCanvas, 0, 0, width, height);
        const sweepY = ((t * 1.9) % (height + 220)) - 110;
        ctx.drawImage(cache.sweepStripCanvas, 0, sweepY - 85, width, 170);

        const list = cache.particlePools['hologram-rain'];
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          const drawX = wrapParallaxCoord(p.x, cameraPx, width, 24);
          const drawY = wrapParallaxCoord(p.y, cameraPy, height, 24);
          ctx.strokeStyle = `rgba(236, 224, 255, ${(p.alpha * 0.68).toFixed(3)})`;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(drawX, drawY);
          ctx.lineTo(drawX + p.vx * 1.8, drawY + p.length);
          ctx.stroke();
        }

        ctx.restore();
        if (advance) {
          tickRef.current += 1;
        }
        return;
      }

      if (kind === 'forest-spores') {
        const sprite = cache.spotlights['forest-spores'];
        if (sprite) {
          ctx.drawImage(
            sprite.canvas,
            glowCenterX - sprite.canvas.width * sprite.centerRatioX,
            glowCenterY - sprite.canvas.height * sprite.centerRatioY
          );
        }
      } else if (kind === 'drafting-dust') {
        const sprite = cache.spotlights['drafting-dust'];
        if (sprite) {
          ctx.drawImage(
            sprite.canvas,
            glowCenterX + width * 0.12 - sprite.canvas.width * sprite.centerRatioX,
            glowCenterY - height * 0.08 - sprite.canvas.height * sprite.centerRatioY
          );
        }

        const step = cache.draftingGridStep;
        const driftX = (((t * 0.22 - cameraPx * 0.85) % step) + step) % step;
        ctx.drawImage(cache.draftingGridCanvas, driftX - step, 0);
      } else if (kind === 'theater-beam-embers') {
        const flicker = 0.085 + Math.sin(t * 0.14) * 0.015;
        const beamWidth = computeTheaterBeamWidth(currentCameraOffsetRef.current, width);
        ctx.save();
        ctx.globalAlpha = easedBloom * (flicker / 0.1);
        ctx.drawImage(cache.theaterBeamCanvas, 0, 0, beamWidth, height);
        ctx.restore();
      } else if (kind === 'ivory-sunlight') {
        const sprite = cache.spotlights['ivory-sunlight'];
        if (sprite) {
          ctx.drawImage(
            sprite.canvas,
            glowCenterX - sprite.canvas.width * sprite.centerRatioX,
            glowCenterY - sprite.canvas.height * sprite.centerRatioY
          );
        }
      } else if (kind === 'hologram-rain') {
        // Pre-baked amethyst atmospheric glow + pre-baked CRT scanlines & sweep strip
        const sprite = cache.spotlights['hologram-rain'];
        if (sprite) {
          ctx.drawImage(
            sprite.canvas,
            glowCenterX - sprite.canvas.width * sprite.centerRatioX,
            glowCenterY - sprite.canvas.height * sprite.centerRatioY
          );
        }

        ctx.drawImage(cache.scanlineCanvas, 0, 0, width, height);
        const sweepY = ((t * 1.9) % (height + 220)) - 110;
        ctx.drawImage(cache.sweepStripCanvas, 0, sweepY - 85, width, 170);
      }

      const list = particlesRef.current;
      for (let i = 0; i < list.length; i++) {
        const p = advance
          ? (list[i] = stepAtmosphereParticle(list[i], kind, width, height, t))
          : list[i];

        const drawX = wrapParallaxCoord(p.x, cameraPx, width, 24);
        const drawY =
          kind === 'hologram-rain'
            ? wrapParallaxCoord(p.y, cameraPy, height, 24)
            : p.y;

        if (kind === 'hologram-rain') {
          ctx.strokeStyle = `rgba(232, 204, 255, ${p.alpha})`;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(drawX, drawY);
          ctx.lineTo(drawX + p.vx * 1.8, drawY + p.length);
          ctx.stroke();
        } else if (kind === 'drafting-dust') {
          ctx.fillStyle = `rgba(20, 8, 2, ${p.alpha * 0.85})`;
          ctx.fillRect(drawX, drawY, p.size * 1.4, p.size * 1.4);
        } else if (kind === 'ivory-sunlight') {
          ctx.fillStyle = `rgba(75, 68, 59, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(drawX, drawY, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'theater-beam-embers') {
          ctx.fillStyle = `rgba(255, 226, 205, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(drawX, drawY, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(216, 245, 224, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(drawX, drawY, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      if (advance) {
        tickRef.current += 1;
      }
    };

    const themeChanged = prevThemeRef.current !== theme;
    if (themeChanged || particlesRef.current.length === 0 || canvas.width === 0) {
      prevThemeRef.current = theme;
      currentCameraOffsetRef.current = targetSlideOffsetRef.current;
      currentVerticalOffsetRef.current = targetVerticalOffsetRef.current;
      setup(true);
      fadeStartMsRef.current = isActive ? performance.now() : 0;
    } else if (isActive && fadeStartMsRef.current === 0) {
      currentCameraOffsetRef.current = targetSlideOffsetRef.current;
      currentVerticalOffsetRef.current = targetVerticalOffsetRef.current;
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
      const elapsedMs = now - lastDrawMs;
      if (elapsedMs >= FRAME_INTERVAL_MS) {
        lastDrawMs = now;
        draw(true, now, Math.min(0.06, elapsedMs / 1000));
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', handleResize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [theme, isActive, overlayMode]);

  return (
    <canvas
      ref={canvasRef}
      data-testid={
        overlayMode === 'rain-crt-only'
          ? `slide-atmosphere-crt-overlay-${theme}`
          : `slide-atmosphere-${theme}`
      }
      data-active={isActive ? 'true' : 'false'}
      data-theme={theme}
      aria-hidden="true"
      style={{
        transition: isActive
          ? 'opacity 1150ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'opacity 680ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`absolute inset-0 w-full h-full pointer-events-none select-none ${
        overlayMode === 'rain-crt-only' ? 'z-20' : 'z-0'
      } ${isActive ? 'opacity-100' : 'opacity-0'}`}
    />
  );
};
