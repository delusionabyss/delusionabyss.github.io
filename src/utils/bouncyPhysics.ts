export interface PhysicsBoxBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface BouncyBodyState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  isMoving: boolean;
  bounced?: boolean;
}

export interface PointerSample {
  x: number;
  y: number;
  t: number;
}

export const BOUNCY_RESTITUTION = 0.96;
export const BOUNCY_FRICTION_PER_FRAME = 0.9968; // keeps flings screaming across edges
export const BOUNCY_STOP_SPEED_PX_SEC = 28;
export const MAX_THROW_SPEED_PX_SEC = 7600;

export function clampBoxToBounds(
  x: number,
  y: number,
  bounds: PhysicsBoxBounds
): { x: number; y: number } {
  const minX = bounds.minX;
  const maxX = Math.max(bounds.minX, bounds.maxX);
  const minY = bounds.minY;
  const maxY = Math.max(bounds.minY, bounds.maxY);

  return {
    x: Math.min(maxX, Math.max(minX, x)),
    y: Math.min(maxY, Math.max(minY, y)),
  };
}

export function stepBouncyBody(
  state: BouncyBodyState,
  bounds: PhysicsBoxBounds,
  dtSec: number,
  restitution = BOUNCY_RESTITUTION,
  frictionPerFrame = BOUNCY_FRICTION_PER_FRAME,
  stopSpeed = BOUNCY_STOP_SPEED_PX_SEC,
  rng: () => number = Math.random
): BouncyBodyState {
  const safeDt = Math.min(0.05, Math.max(0.001, dtSec));
  const maxX = Math.max(bounds.minX, bounds.maxX);
  const maxY = Math.max(bounds.minY, bounds.maxY);

  // Sub-step high-speed motion so rapid wall hits never tunnel
  const totalDist = Math.hypot(state.vx * safeDt, state.vy * safeDt);
  const substeps = Math.min(6, Math.max(1, Math.ceil(totalDist / 45)));
  const subDt = safeDt / substeps;

  let nextX = state.x;
  let nextY = state.y;
  let nextVx = state.vx;
  let nextVy = state.vy;
  let bounced = false;

  for (let s = 0; s < substeps; s++) {
    nextX += nextVx * subDt;
    nextY += nextVy * subDt;

    let hitX = false;
    let hitY = false;

    if (nextX <= bounds.minX && nextVx <= 0) {
      nextX = bounds.minX + (bounds.minX - nextX) * restitution;
      nextX = Math.min(maxX, Math.max(bounds.minX, nextX));
      nextVx = Math.abs(nextVx) * restitution;
      hitX = maxX > bounds.minX;
    } else if (nextX >= maxX && nextVx >= 0) {
      nextX = maxX - (nextX - maxX) * restitution;
      nextX = Math.min(maxX, Math.max(bounds.minX, nextX));
      nextVx = -Math.abs(nextVx) * restitution;
      hitX = maxX > bounds.minX;
    }

    if (nextY <= bounds.minY && nextVy <= 0) {
      nextY = bounds.minY + (bounds.minY - nextY) * restitution;
      nextY = Math.min(maxY, Math.max(bounds.minY, nextY));
      nextVy = Math.abs(nextVy) * restitution;
      hitY = maxY > bounds.minY;
    } else if (nextY >= maxY && nextVy >= 0) {
      nextY = maxY - (nextY - maxY) * restitution;
      nextY = Math.min(maxY, Math.max(bounds.minY, nextY));
      nextVy = -Math.abs(nextVy) * restitution;
      hitY = maxY > bounds.minY;
    }

    if (hitX || hitY) {
      bounced = true;
      // Add wild cross-axis spin deflection so straight throws ricochet chaotically around the screen
      const speed = Math.hypot(nextVx, nextVy);
      if (speed > 260) {
        const sign = rng() < 0.5 ? -1 : 1;
        const angleKick = (0.14 + rng() * 0.22) * sign;
        if (hitX) {
          nextVy += nextVx * Math.sin(angleKick) * 0.55;
        }
        if (hitY) {
          nextVx += nextVy * Math.sin(angleKick) * 0.55;
        }
        // Renormalize energy back to post-restitution magnitude so chaos redirects rather than adding free energy
        const afterSpeed = Math.hypot(nextVx, nextVy);
        if (afterSpeed > 0.001) {
          const targetSpeed = Math.min(MAX_THROW_SPEED_PX_SEC, speed);
          nextVx = (nextVx / afterSpeed) * targetSpeed;
          nextVy = (nextVy / afterSpeed) * targetSpeed;
        }
      }
    }
  }

  const damping = Math.pow(frictionPerFrame, safeDt * 60);
  nextVx *= damping;
  nextVy *= damping;

  const speed = Math.hypot(nextVx, nextVy);
  if (speed < stopSpeed) {
    return {
      x: nextX,
      y: nextY,
      vx: 0,
      vy: 0,
      isMoving: false,
      bounced,
    };
  }

  return {
    x: nextX,
    y: nextY,
    vx: nextVx,
    vy: nextVy,
    isMoving: true,
    bounced,
  };
}

export function computeThrowVelocity(
  samples: ReadonlyArray<PointerSample>,
  boostFactor = 2.35,
  maxSpeed = MAX_THROW_SPEED_PX_SEC
): { vx: number; vy: number } {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const latest = samples[samples.length - 1];

  // Find earliest sample within the last 100ms window
  let oldest = samples[0];
  for (let i = samples.length - 2; i >= 0; i--) {
    oldest = samples[i];
    if (latest.t - oldest.t >= 75) break;
  }

  const dtSec = (latest.t - oldest.t) / 1000;
  if (dtSec <= 0.004) return { vx: 0, vy: 0 };

  let vx = ((latest.x - oldest.x) / dtSec) * boostFactor;
  let vy = ((latest.y - oldest.y) / dtSec) * boostFactor;

  const speed = Math.hypot(vx, vy);
  if (speed > maxSpeed) {
    const scale = maxSpeed / speed;
    vx *= scale;
    vy *= scale;
  }

  return { vx, vy };
}
