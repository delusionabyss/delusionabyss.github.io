import { PresentationSectionTheme } from './presentationLogic';

export type AtmosphereEffectKind =
  | 'forest-spores'
  | 'drafting-dust'
  | 'theater-beam-embers'
  | 'ivory-sunlight'
  | 'hologram-rain';

export interface AtmosphereParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  length: number;
}

export function getEffectKindForTheme(theme: PresentationSectionTheme): AtmosphereEffectKind {
  switch (theme) {
    case 'green':
      return 'forest-spores';
    case 'orange':
      return 'drafting-dust';
    case 'red':
      return 'theater-beam-embers';
    case 'ivory':
      return 'ivory-sunlight';
    case 'magenta':
      return 'hologram-rain';
  }
}

export function createAtmosphereParticles(
  kind: AtmosphereEffectKind,
  width: number,
  height: number,
  count?: number,
  randomFn: () => number = Math.random
): AtmosphereParticle[] {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const targetCount =
    count ??
    (kind === 'hologram-rain'
      ? 64
      : kind === 'drafting-dust'
        ? 32
        : kind === 'ivory-sunlight'
          ? 28
          : 42);

  const particles: AtmosphereParticle[] = [];
  for (let i = 0; i < targetCount; i++) {
    const r = randomFn();
    if (kind === 'hologram-rain') {
      particles.push({
        x: randomFn() * safeW,
        y: randomFn() * safeH,
        vx: -1.15 - randomFn() * 0.55,
        vy: 5.4 + randomFn() * 4.4,
        size: 0.9 + randomFn() * 0.85,
        alpha: 0.11 + r * 0.26,
        phase: randomFn() * Math.PI * 2,
        length: 14 + randomFn() * 20,
      });
    } else if (kind === 'theater-beam-embers') {
      particles.push({
        x: randomFn() * safeW,
        y: randomFn() * safeH,
        vx: 0.12 + (randomFn() - 0.5) * 0.35,
        vy: -0.35 - randomFn() * 0.65,
        size: 1.1 + randomFn() * 2.1,
        alpha: 0.16 + r * 0.42,
        phase: randomFn() * Math.PI * 2,
        length: 0,
      });
    } else if (kind === 'drafting-dust' || kind === 'ivory-sunlight') {
      particles.push({
        x: randomFn() * safeW,
        y: randomFn() * safeH,
        vx: (randomFn() - 0.5) * 0.24,
        vy: (randomFn() - 0.5) * 0.2,
        size: 0.9 + randomFn() * 1.3,
        alpha: (kind === 'ivory-sunlight' ? 0.08 : 0.14) + r * (kind === 'ivory-sunlight' ? 0.14 : 0.22),
        phase: randomFn() * Math.PI * 2,
        length: 0,
      });
    } else {
      // forest-spores
      particles.push({
        x: randomFn() * safeW,
        y: randomFn() * safeH,
        vx: (randomFn() - 0.5) * 0.28,
        vy: -0.25 - randomFn() * 0.5,
        size: 1.2 + randomFn() * 2.2,
        alpha: 0.15 + r * 0.38,
        phase: randomFn() * Math.PI * 2,
        length: 0,
      });
    }
  }
  return particles;
}

export function stepAtmosphereParticleInPlace(
  p: AtmosphereParticle,
  kind: AtmosphereEffectKind,
  width: number,
  height: number,
  tickCount: number,
  dtScale = 1
): AtmosphereParticle {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);

  const sway =
    kind === 'hologram-rain'
      ? 0
      : Math.sin(tickCount * 0.045 + p.phase) * 0.28;

  let nx = p.x + (p.vx + sway) * dtScale;
  let ny = p.y + p.vy * dtScale;

  if (nx < -24) nx = safeW + 24;
  else if (nx > safeW + 24) nx = -24;

  if (ny < -24) ny = safeH + 24;
  else if (ny > safeH + 24) ny = -24;

  p.x = nx;
  p.y = ny;
  return p;
}

export function stepAtmosphereParticle(
  p: AtmosphereParticle,
  kind: AtmosphereEffectKind,
  width: number,
  height: number,
  tickCount: number,
  dtScale = 1
): AtmosphereParticle {
  const copy = { ...p };
  return stepAtmosphereParticleInPlace(copy, kind, width, height, tickCount, dtScale);
}

/**
 * Wraps a particle X coordinate relative to a moving camera offset cleanly into
 * [-margin, width + margin] so horizontal slide parallax loops seamlessly.
 */
export function wrapParallaxCoord(
  coord: number,
  cameraOffset: number,
  viewportSpan: number,
  margin = 24
): number {
  const span = Math.max(1, viewportSpan) + margin * 2;
  const shifted = coord - cameraOffset + margin;
  const wrapped = ((shifted % span) + span) % span;
  return wrapped - margin;
}

/**
 * Computes a continuous, wrap-free theater projector beam width across any
 * number of red slides so transitions never hit modulo jump discontinuities.
 */
export function computeTheaterBeamWidth(slideOffset: number, viewportWidth: number): number {
  const safeWidth = Math.max(1, viewportWidth);
  const beamShift = safeWidth * (0.12 - Math.sin(slideOffset * Math.PI * 0.5) * 0.11);
  return Math.max(1, safeWidth - beamShift * 0.9);
}

export const ALL_PRESENTATION_THEMES: readonly PresentationSectionTheme[] = [
  'green',
  'orange',
  'red',
  'ivory',
  'magenta',
] as const;

export interface AtmosphereSpotlightSpec {
  spriteSize: number;
  offsetX: number;
  offsetY: number;
  innerRadius: number;
  outerRadius: number;
  innerColor: string;
  outerColor: string;
}

/**
 * Generates initial particle pools for every presentation section upfront so
 * switching themes never triggers particle allocation during slide transitions.
 */
export function createAllThemeParticlePools(
  width: number,
  height: number,
  randomFn: () => number = Math.random
): Record<AtmosphereEffectKind, AtmosphereParticle[]> {
  return {
    'forest-spores': createAtmosphereParticles('forest-spores', width, height, undefined, randomFn),
    'drafting-dust': createAtmosphereParticles('drafting-dust', width, height, undefined, randomFn),
    'theater-beam-embers': createAtmosphereParticles(
      'theater-beam-embers',
      width,
      height,
      undefined,
      randomFn
    ),
    'ivory-sunlight': createAtmosphereParticles('ivory-sunlight', width, height, undefined, randomFn),
    'hologram-rain': createAtmosphereParticles('hologram-rain', width, height, undefined, randomFn),
  };
}

/**
 * Computes pure offscreen spotlight sprite geometry matching each theme's
 * radial gradient parameters identically so sprites can be pre-baked upfront.
 */
export function getAtmosphereSpotlightSpec(
  kind: AtmosphereEffectKind,
  width: number,
  height: number
): AtmosphereSpotlightSpec | null {
  const maxDim = Math.max(1, width, height);
  if (kind === 'forest-spores') {
    const outerRadius = maxDim * 0.62;
    return {
      spriteSize: Math.ceil(outerRadius * 2 + height * 0.28),
      offsetX: 0,
      offsetY: height * 0.12,
      innerRadius: 20,
      outerRadius,
      innerColor: 'rgba(130, 210, 155, 0.13)',
      outerColor: 'rgba(0, 0, 0, 0)',
    };
  }
  if (kind === 'drafting-dust') {
    const outerRadius = maxDim * 0.68;
    return {
      spriteSize: Math.ceil(outerRadius * 2 + Math.max(width, height) * 0.15),
      offsetX: -width * 0.02,
      offsetY: height * 0.04,
      innerRadius: 10,
      outerRadius,
      innerColor: 'rgba(255, 240, 220, 0.28)',
      outerColor: 'rgba(255, 184, 122, 0)',
    };
  }
  if (kind === 'ivory-sunlight') {
    const outerRadius = maxDim * 0.66;
    return {
      spriteSize: Math.ceil(outerRadius * 2 + height * 0.2),
      offsetX: width * 0.04,
      offsetY: height * 0.06,
      innerRadius: 16,
      outerRadius,
      innerColor: 'rgba(255, 253, 246, 0.58)',
      outerColor: 'rgba(243, 238, 225, 0)',
    };
  }
  if (kind === 'hologram-rain') {
    const outerRadius = maxDim * 0.64;
    return {
      spriteSize: Math.ceil(outerRadius * 2 + height * 0.24),
      offsetX: 0,
      offsetY: height * 0.1,
      innerRadius: 24,
      outerRadius,
      innerColor: 'rgba(208, 162, 255, 0.145)',
      outerColor: 'rgba(70, 34, 94, 0)',
    };
  }
  return null;
}
