import {
  AtmosphereEffectKind,
  AtmosphereParticle,
  createAllThemeParticlePools,
  getAtmosphereSpotlightSpec,
} from './slideAtmosphere';

export interface PrebakedSpotlightSprite {
  canvas: HTMLCanvasElement;
  centerRatioX: number;
  centerRatioY: number;
}

export interface SlideAtmosphereMemoryCache {
  width: number;
  height: number;
  particlePools: Record<AtmosphereEffectKind, AtmosphereParticle[]>;
  spotlights: Partial<Record<AtmosphereEffectKind, PrebakedSpotlightSprite>>;
  draftingGridCanvas: HTMLCanvasElement;
  draftingGridStep: number;
  theaterBeamCanvas: HTMLCanvasElement;
  scanlineCanvas: HTMLCanvasElement;
  sweepStripCanvas: HTMLCanvasElement;
}

let cachedEffects: SlideAtmosphereMemoryCache | null = null;

function createOffscreenCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function bakeSpotlightSprite(
  kind: AtmosphereEffectKind,
  width: number,
  height: number
): PrebakedSpotlightSprite | undefined {
  const spec = getAtmosphereSpotlightSpec(kind, width, height);
  if (!spec) return undefined;

  const size = Math.max(2, spec.spriteSize);
  const canvas = createOffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(
    cx,
    cy,
    spec.innerRadius,
    cx + spec.offsetX,
    cy + spec.offsetY,
    spec.outerRadius
  );
  grad.addColorStop(0, spec.innerColor);
  grad.addColorStop(1, spec.outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return {
    canvas,
    centerRatioX: 0.5,
    centerRatioY: 0.5,
  };
}

function bakeDraftingGridCanvas(width: number, height: number, step = 120): HTMLCanvasElement {
  const totalWidth = Math.max(step * 2, Math.ceil(width) + step * 2);
  const canvas = createOffscreenCanvas(totalWidth, Math.max(1, Math.ceil(height)));
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.strokeStyle = 'rgba(20, 8, 2, 0.075)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= totalWidth; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, canvas.height);
  }
  ctx.stroke();
  return canvas;
}

function bakeTheaterBeamCanvas(width: number, height: number): HTMLCanvasElement {
  const safeW = Math.max(1, Math.ceil(width));
  const safeH = Math.max(1, Math.ceil(height));
  const canvas = createOffscreenCanvas(safeW, safeH);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const beamGrad = ctx.createLinearGradient(0, 0, safeW * 0.78, safeH);
  beamGrad.addColorStop(0, 'rgba(255, 214, 188, 0.10)');
  beamGrad.addColorStop(0.55, 'rgba(255, 160, 140, 0.041)');
  beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(safeW * 0.85, safeH);
  ctx.lineTo(safeW * 0.12, safeH);
  ctx.closePath();
  ctx.fill();
  return canvas;
}

function bakeScanlineCanvas(width: number, height: number): HTMLCanvasElement {
  const safeW = Math.max(1, Math.ceil(width));
  const safeH = Math.max(1, Math.ceil(height));
  const canvas = createOffscreenCanvas(safeW, safeH);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = 'rgba(232, 204, 255, 0.022)';
  for (let y = 0; y < safeH; y += 6) {
    ctx.fillRect(0, y, safeW, 1);
  }
  return canvas;
}

function bakeSweepStripCanvas(): HTMLCanvasElement {
  const canvas = createOffscreenCanvas(4, 170);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const sweepGrad = ctx.createLinearGradient(0, 0, 0, 170);
  sweepGrad.addColorStop(0, 'rgba(232, 204, 255, 0)');
  sweepGrad.addColorStop(0.5, 'rgba(232, 204, 255, 0.05)');
  sweepGrad.addColorStop(1, 'rgba(232, 204, 255, 0)');
  ctx.fillStyle = sweepGrad;
  ctx.fillRect(0, 0, 4, 170);
  return canvas;
}

/**
 * Pre-bakes every presentation slide atmosphere effect (particle pools,
 * radial spotlights, drafting grid, theater beam, CRT scanlines, and sweep
 * strip) into offscreen in-memory canvases so runtime frames only execute fast
 * GPU/compositor blits.
 */
export function warmSlideAtmosphereCache(
  width: number,
  height: number
): SlideAtmosphereMemoryCache {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));

  if (cachedEffects && cachedEffects.width === safeW && cachedEffects.height === safeH) {
    return cachedEffects;
  }

  const spotlights: Partial<Record<AtmosphereEffectKind, PrebakedSpotlightSprite>> = {
    'forest-spores': bakeSpotlightSprite('forest-spores', safeW, safeH),
    'drafting-dust': bakeSpotlightSprite('drafting-dust', safeW, safeH),
    'ivory-sunlight': bakeSpotlightSprite('ivory-sunlight', safeW, safeH),
    'hologram-rain': bakeSpotlightSprite('hologram-rain', safeW, safeH),
  };

  cachedEffects = {
    width: safeW,
    height: safeH,
    particlePools: createAllThemeParticlePools(safeW, safeH),
    spotlights,
    draftingGridCanvas: bakeDraftingGridCanvas(safeW, safeH, 120),
    draftingGridStep: 120,
    theaterBeamCanvas: bakeTheaterBeamCanvas(safeW, safeH),
    scanlineCanvas: bakeScanlineCanvas(safeW, safeH),
    sweepStripCanvas: bakeSweepStripCanvas(),
  };

  return cachedEffects;
}

export function getOrBakeSlideAtmosphereCache(
  width: number,
  height: number
): SlideAtmosphereMemoryCache {
  return warmSlideAtmosphereCache(width, height);
}

export function clearSlideAtmosphereCache(): void {
  cachedEffects = null;
}
