import React, { useEffect, useRef } from 'react';
import { PresentationSectionTheme } from '../utils/presentationLogic';
import {
  AtmosphereParticle,
  createAtmosphereParticles,
  getEffectKindForTheme,
  stepAtmosphereParticle,
} from '../utils/slideAtmosphere';

interface SlideAtmosphereCanvasProps {
  theme: PresentationSectionTheme;
  isActive: boolean;
}

const FRAME_INTERVAL_MS = 40; // ~25 fps for subtle, battery- & 4GB-RAM-friendly ambience

export const SlideAtmosphereCanvas: React.FC<SlideAtmosphereCanvasProps> = ({
  theme,
  isActive,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<AtmosphereParticle[]>([]);
  const tickRef = useRef<number>(0);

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

    const setup = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particlesRef.current = createAtmosphereParticles(kind, width, height);
    };

    const draw = (advance: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const t = tickRef.current;

      if (kind === 'forest-spores') {
        // Subtle volumetric canopy gradient
        const glow = ctx.createRadialGradient(
          width * 0.5,
          height * 0.25,
          20,
          width * 0.5,
          height * 0.45,
          Math.max(width, height) * 0.65
        );
        glow.addColorStop(0, 'rgba(130, 210, 155, 0.08)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      } else if (kind === 'drafting-dust') {
        // Warm sunlit studio glow + delicate espresso drafting hairlines
        const sunGlow = ctx.createRadialGradient(
          width * 0.72,
          height * 0.22,
          10,
          width * 0.68,
          height * 0.28,
          Math.max(width, height) * 0.72
        );
        sunGlow.addColorStop(0, 'rgba(255, 240, 220, 0.22)');
        sunGlow.addColorStop(1, 'rgba(255, 184, 122, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = 'rgba(20, 8, 2, 0.055)';
        ctx.lineWidth = 1;
        const step = 120;
        const driftX = (t * 0.25) % step;
        ctx.beginPath();
        for (let x = driftX; x < width; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
        }
        ctx.stroke();
      } else if (kind === 'theater-beam-embers') {
        // Soft flickering cinema projector cone from upper left
        const flicker = 0.075 + Math.sin(t * 0.14) * 0.015;
        const beamGrad = ctx.createLinearGradient(0, 0, width * 0.78, height);
        beamGrad.addColorStop(0, `rgba(255, 214, 188, ${flicker})`);
        beamGrad.addColorStop(0.55, 'rgba(255, 160, 140, 0.03)');
        beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(width * 0.85, height);
        ctx.lineTo(width * 0.12, height);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'hologram-rain') {
        // Blade Runner 2049 holographic scanlines + moving scan sweep
        ctx.fillStyle = 'rgba(232, 204, 255, 0.035)';
        for (let y = 0; y < height; y += 6) {
          ctx.fillRect(0, y, width, 1);
        }
        const sweepY = ((t * 3.2) % (height + 160)) - 80;
        const sweepGrad = ctx.createLinearGradient(0, sweepY - 60, 0, sweepY + 60);
        sweepGrad.addColorStop(0, 'rgba(232, 204, 255, 0)');
        sweepGrad.addColorStop(0.5, 'rgba(232, 204, 255, 0.09)');
        sweepGrad.addColorStop(1, 'rgba(232, 204, 255, 0)');
        ctx.fillStyle = sweepGrad;
        ctx.fillRect(0, sweepY - 60, width, 120);
      }

      const list = particlesRef.current;
      for (let i = 0; i < list.length; i++) {
        const p = advance
          ? (list[i] = stepAtmosphereParticle(list[i], kind, width, height, t))
          : list[i];

        if (kind === 'hologram-rain') {
          ctx.strokeStyle = `rgba(232, 204, 255, ${p.alpha})`;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.8, p.y + p.length);
          ctx.stroke();
        } else if (kind === 'drafting-dust') {
          ctx.fillStyle = `rgba(20, 8, 2, ${p.alpha * 0.85})`;
          ctx.fillRect(p.x, p.y, p.size * 1.4, p.size * 1.4);
        } else if (kind === 'theater-beam-embers') {
          ctx.fillStyle = `rgba(255, 226, 205, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(216, 245, 224, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (advance) {
        tickRef.current += 1;
      }
    };

    if (particlesRef.current.length === 0 || canvas.width === 0) {
      setup();
    }

    draw(false);

    if (!isActive || prefersReducedMotion) {
      return;
    }

    const tick = (now: number) => {
      if (now - lastDrawMs >= FRAME_INTERVAL_MS) {
        lastDrawMs = now;
        draw(true);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', setup);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', setup);
    };
  }, [theme, isActive]);

  return (
    <canvas
      ref={canvasRef}
      data-testid={`slide-atmosphere-${theme}`}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none select-none z-0"
    />
  );
};
