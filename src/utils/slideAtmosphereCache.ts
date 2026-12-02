import {
  ALL_PRESENTATION_THEMES,
  AtmosphereEffectKind,
  AtmosphereParticle,
  createAllThemeParticlePools,
  getAtmosphereSpotlightSpec,
  getEffectKindForTheme,
} from './slideAtmosphere';

export interface PrebakedSpotlightSprite {
  canvas: HTMLCanvasElement;
  displayWidth: number;
  displayHeight: number;
  centerRatioX: number;
  centerRatioY: number;
}

export interface ParticleAlphaBucket {
  alpha: number;
  particles: AtmosphereParticle[];
}

export interface SlideAtmosphereMemoryCache {
  width: number;
  height: number;
  particlePools: Record<AtmosphereEffectKind, AtmosphereParticle[]>;
  particleBuckets: Record<AtmosphereEffectKind, ParticleAlphaBucket[]>;
  spotlights: Partial<Record<AtmosphereEffectKind, PrebakedSpotlightSprite>>;
  draftingGridStep: number;
  theaterBeamCanvas: HTMLCanvasElement;
  sweepStripCanvas: HTMLCanvasElement;
}

const MAX_SPOTLIGHT_TEX_SIZE = 512;
const SPOTLIGHT_TEX_SCALE = 0.25;
const BEAM_TEX_SCALE = 0.5;
const ALPHA_BUCKET_COUNT = 4;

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

  const displaySize = Math.max(2, spec.spriteSize);
  const texSize = Math.max(
    64,
    Math.min(MAX_SPOTLIGHT_TEX_SIZE, Math.round(displaySize * SPOTLIGHT_TEX_SCALE))
  );
  const scale = texSize / displaySize;

  const canvas = createOffscreenCanvas(texSize, texSize);
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  const cx = texSize / 2;
  const cy = texSize / 2;
  const grad = ctx.createRadialGradient(
    cx,
    cy,
    spec.innerRadius * scale,
    cx + spec.offsetX * scale,
    cy + spec.offsetY * scale,
    spec.outerRadius * scale
  );
  grad.addColorStop(0, spec.innerColor);
  grad.addColorStop(1, spec.outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, texSize, texSize);

  return {
    canvas,
    displayWidth: displaySize,
    displayHeight: displaySize,
    centerRatioX: 0.5,
    centerRatioY: 0.5,
  };
}

function bakeTheaterBeamCanvas(width: number, height: number): HTMLCanvasElement {
  const texW = Math.max(128, Math.ceil(width * BEAM_TEX_SCALE));
  const texH = Math.max(128, Math.ceil(height * BEAM_TEX_SCALE));
  const canvas = createOffscreenCanvas(texW, texH);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const beamGrad = ctx.createLinearGradient(0, 0, texW * 0.78, texH);
  beamGrad.addColorStop(0, 'rgba(255, 214, 188, 0.10)');
  beamGrad.addColorStop(0.55, 'rgba(255, 160, 140, 0.041)');
  beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(texW * 0.85, texH);
  ctx.lineTo(texW * 0.12, texH);
  ctx.closePath();
  ctx.fill();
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

function buildParticleBuckets(particles: AtmosphereParticle[]): ParticleAlphaBucket[] {
  if (particles.length === 0) return [];
  let minA = Infinity;
  let maxA = -Infinity;
  for (let i = 0; i < particles.length; i++) {
    const a = particles[i].alpha;
    if (a < minA) minA = a;
    if (a > maxA) maxA = a;
  }
  const span = Math.max(0.001, maxA - minA);
  const buckets: AtmosphereParticle[][] = Array.from({ length: ALPHA_BUCKET_COUNT }, () => []);
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const norm = (p.alpha - minA) / span;
    const idx = Math.min(ALPHA_BUCKET_COUNT - 1, Math.floor(norm * ALPHA_BUCKET_COUNT));
    buckets[idx].push(p);
  }
  const result: ParticleAlphaBucket[] = [];
  for (let b = 0; b < buckets.length; b++) {
    const group = buckets[b];
    if (group.length === 0) continue;
    let sum = 0;
    for (let i = 0; i < group.length; i++) sum += group[i].alpha;
    result.push({
      alpha: Number((sum / group.length).toFixed(3)),
      particles: group,
    });
  }
  return result;
}

/**
 * Pre-bakes compact GPU-friendly spotlight sprites, theater beam, sweep strip,
 * and pre-bucketed particle pools so runtime frames execute minimal draw calls
 * and low VRAM bandwidth on low-end laptops.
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

  const particlePools = createAllThemeParticlePools(safeW, safeH);
  const particleBuckets = {} as Record<AtmosphereEffectKind, ParticleAlphaBucket[]>;
  for (const theme of ALL_PRESENTATION_THEMES) {
    const kind = getEffectKindForTheme(theme);
    particleBuckets[kind] = buildParticleBuckets(particlePools[kind]);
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
    particlePools,
    particleBuckets,
    spotlights,
    draftingGridStep: 120,
    theaterBeamCanvas: bakeTheaterBeamCanvas(safeW, safeH),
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
