import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BouncyBodyState,
  clampBoxToBounds,
  computeThrowVelocity,
  stepBouncyBody,
} from './bouncyPhysics';

test('stepBouncyBody reverses velocity with restitution on all 4 viewport edges', () => {
  const bounds = { minX: 0, maxX: 500, minY: 0, maxY: 400 };

  const hitRight = stepBouncyBody(
    { x: 495, y: 100, vx: 1000, vy: 0, isMoving: true },
    bounds,
    0.016
  );
  assert.ok(hitRight.vx < 0, 'Expected horizontal velocity to bounce leftward');
  assert.equal(hitRight.bounced, true);
  assert.ok(hitRight.x <= 500 && hitRight.x >= 0);

  const midAir = stepBouncyBody(
    { x: 200, y: 200, vx: 200, vy: 100, isMoving: true },
    bounds,
    0.016
  );
  assert.equal(midAir.bounced, false);

  const hitLeft = stepBouncyBody(
    { x: 5, y: 100, vx: -1000, vy: 0, isMoving: true },
    bounds,
    0.016
  );
  assert.ok(hitLeft.vx > 0, 'Expected horizontal velocity to bounce rightward');
  assert.equal(hitLeft.bounced, true);

  const hitBottom = stepBouncyBody(
    { x: 100, y: 395, vx: 0, vy: 1200, isMoving: true },
    bounds,
    0.016
  );
  assert.ok(hitBottom.vy < 0, 'Expected vertical velocity to bounce upward');
  assert.equal(hitBottom.bounced, true);

  const hitTop = stepBouncyBody(
    { x: 100, y: 5, vx: 0, vy: -1200, isMoving: true },
    bounds,
    0.016
  );
  assert.ok(hitTop.vy > 0, 'Expected vertical velocity to bounce downward');
  assert.equal(hitTop.bounced, true);
});

test('stepBouncyBody settles cleanly to stationary once speed falls below stop threshold', () => {
  const bounds = { minX: 0, maxX: 800, minY: 0, maxY: 600 };
  let state: BouncyBodyState = { x: 200, y: 200, vx: 3200, vy: 2600, isMoving: true };
  let bounces = 0;

  for (let i = 0; i < 2000 && state.isMoving; i++) {
    state = stepBouncyBody(state, bounds, 0.016);
    if (state.bounced) bounces++;
  }

  assert.ok(bounces >= 8, `Expected crazy multi-wall ricochets, got ${bounces}`);
  assert.equal(state.isMoving, false);
  assert.equal(state.vx, 0);
  assert.equal(state.vy, 0);
});

test('computeThrowVelocity calculates boosted fast velocity from pointer history and clampBoxToBounds constrains position', () => {
  const v = computeThrowVelocity([
    { x: 100, y: 100, t: 0 },
    { x: 200, y: 50, t: 50 },
  ]);
  assert.ok(v.vx > 3500 && v.vy < -1500);

  const clamped = clampBoxToBounds(900, -40, { minX: 0, maxX: 500, minY: 0, maxY: 400 });
  assert.deepEqual(clamped, { x: 500, y: 0 });
});
