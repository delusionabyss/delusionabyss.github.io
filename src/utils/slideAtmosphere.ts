import { PresentationSectionTheme } from './presentationLogic';

export type AtmosphereEffectKind =
  | 'forest-spores'
  | 'drafting-dust'
  | 'theater-beam-embers'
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
    (kind === 'hologram-rain' ? 64 : kind === 'drafting-dust' ? 32 : 42);

  const particles: AtmosphereParticle[] = [];
  for (let i = 0; i < targetCount; i++) {
    const r = randomFn();
    if (kind === 'hologram-rain') {
      particles.push({
        x: randomFn() * safeW,
        y: randomFn() * safeH,
        vx: -1.35 - randomFn() * 0.65,
        vy: 6.5 + randomFn() * 5.5,
        size: 0.9 + randomFn() * 0.9,
        alpha: 0.14 + r * 0.34,
        phase: randomFn() * Math.PI * 2,
        length: 14 + randomFn() * 22,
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
    } else if (kind === 'drafting-dust') {
      particles.push({
        x: randomFn() * safeW,
        y: randomFn() * safeH,
        vx: (randomFn() - 0.5) * 0.3,
        vy: (randomFn() - 0.5) * 0.25,
        size: 1.0 + randomFn() * 1.4,
        alpha: 0.14 + r * 0.22,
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

export function stepAtmosphereParticle(
  p: AtmosphereParticle,
  kind: AtmosphereEffectKind,
  width: number,
  height: number,
  tickCount: number
): AtmosphereParticle {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);

  const sway =
    kind === 'hologram-rain'
      ? 0
      : Math.sin(tickCount * 0.045 + p.phase) * 0.28;

  let nx = p.x + p.vx + sway;
  let ny = p.y + p.vy;

  if (nx < -24) nx = safeW + 24;
  else if (nx > safeW + 24) nx = -24;

  if (ny < -24) ny = safeH + 24;
  else if (ny > safeH + 24) ny = -24;

  return {
    ...p,
    x: nx,
    y: ny,
  };
}
