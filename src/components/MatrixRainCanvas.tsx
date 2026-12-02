import React, { useEffect, useRef } from 'react';
import {
  MatrixColumnState,
  createMatrixColumns,
  pickMatrixGlyph,
  stepMatrixColumn,
} from '../utils/matrixRain';

const CELL_SIZE_PX = 20;
const FRAME_INTERVAL_MS = 38; // ~26 fps classic phosphor rain cadence (light on CPU/RAM)

export const MatrixRainCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let columns: MatrixColumnState[] = [];
    let totalRows = 1;
    let rafId = 0;
    let lastDrawMs = 0;

    const setupCanvas = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      // Fill pure CRT black initially
      ctx.fillStyle = '#010502';
      ctx.fillRect(0, 0, width, height);

      const colCount = Math.max(1, Math.ceil(width / CELL_SIZE_PX));
      totalRows = Math.max(1, Math.ceil(height / CELL_SIZE_PX));
      columns = createMatrixColumns(colCount, totalRows);
      ctx.font = `600 ${CELL_SIZE_PX - 2}px "IBM Plex Mono", monospace`;
      ctx.textBaseline = 'top';
    };

    const drawFrame = () => {
      // Translucent black sweep creates iconic fading phosphor trail
      ctx.fillStyle = 'rgba(1, 7, 2, 0.085)';
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        const x = i * CELL_SIZE_PX;
        const rowInt = Math.floor(col.row);
        const y = rowInt * CELL_SIZE_PX;

        if (rowInt >= 0 && rowInt <= totalRows + 1) {
          // Draw crisp glowing lead character
          ctx.fillStyle = '#E6FFED';
          ctx.fillText(col.headGlyph, x, y);

          // Overpaint previous head row with saturated phosphor green so trails glow
          if (rowInt - 1 >= 0) {
            ctx.fillStyle = Math.random() > 0.25 ? '#00EE55' : '#00A83B';
            ctx.fillText(pickMatrixGlyph(), x, (rowInt - 1) * CELL_SIZE_PX);
          }
        }

        columns[i] = stepMatrixColumn(col, totalRows);
      }
    };

    setupCanvas();

    if (prefersReducedMotion) {
      // Pre-step a few quiet static frames without continuous loop
      for (let k = 0; k < 24; k++) drawFrame();
      return;
    }

    // Warm up ~14 steps immediately so rain is already mid-screen on first paint
    for (let k = 0; k < 14; k++) drawFrame();

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      if (now - lastDrawMs >= FRAME_INTERVAL_MS) {
        lastDrawMs = now;
        drawFrame();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && rafId === 0) {
        lastDrawMs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }
    window.addEventListener('resize', setupCanvas);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', setupCanvas);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="matrix-rain-canvas"
      aria-hidden="true"
      className="fixed inset-0 w-screen h-screen pointer-events-none select-none"
    />
  );
};
