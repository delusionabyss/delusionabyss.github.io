import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTheaterBeamWidth,
  createAllThemeParticlePools,
  createAtmosphereParticles,
  getAtmosphereSpotlightSpec,
  getEffectKindForTheme,
  stepAtmosphereParticle,
  stepAtmosphereParticleInPlace,
  wrapParallaxCoord,
} from './slideAtmosphere';

test('getEffectKindForTheme maps each presentation section to its bespoke visual effect', () => {
  assert.equal(getEffectKindForTheme('green'), 'forest-spores');
  assert.equal(getEffectKindForTheme('orange'), 'drafting-dust');
  assert.equal(getEffectKindForTheme('red'), 'theater-beam-embers');
  assert.equal(getEffectKindForTheme('ivory'), 'ivory-sunlight');
  assert.equal(getEffectKindForTheme('magenta'), 'hologram-rain');
});

test('createAtmosphereParticles produces bounded coordinates within viewport', () => {
  const particles = createAtmosphereParticles('hologram-rain', 1440, 900, 30, () => 0.42);
  assert.equal(particles.length, 30);
  for (const p of particles) {
    assert.ok(p.x >= 0 && p.x <= 1440);
    assert.ok(p.y >= 0 && p.y <= 900);
    assert.ok(p.length > 0);
  }
});

test('stepAtmosphereParticle wraps particles cleanly across viewport boundaries', () => {
  const falling = { x: 100, y: 920, vx: -1, vy: 8, size: 1, alpha: 0.3, phase: 0, length: 18 };
  const wrappedY = stepAtmosphereParticle(falling, 'hologram-rain', 1440, 900, 10);
  assert.equal(wrappedY.y, -24);

  const rising = { x: 100, y: -24, vx: 0, vy: -1, size: 2, alpha: 0.3, phase: 0, length: 0 };
  const wrappedTop = stepAtmosphereParticle(rising, 'forest-spores', 1440, 900, 10);
  assert.equal(wrappedTop.y, 924);
});

test('wrapParallaxCoord wraps smoothly within [-margin, span + margin] for any camera offset', () => {
  const p1 = wrapParallaxCoord(100, 540, 1440, 24);
  assert.ok(p1 >= -24 && p1 <= 1464);

  const p2 = wrapParallaxCoord(100, -1200, 1440, 24);
  assert.ok(p2 >= -24 && p2 <= 1464);

  assert.equal(wrapParallaxCoord(500, 100, 1440, 24), 400);

  // Vertical downward travel (rows 0..5 across 900px height) wraps cleanly within [-24, 924]
  const vDown = wrapParallaxCoord(300, 5 * 360, 900, 24);
  assert.ok(vDown >= -24 && vDown <= 924);
});

test('createAllThemeParticlePools and getAtmosphereSpotlightSpec prepare all effects upfront', () => {
  const pools = createAllThemeParticlePools(1440, 900, () => 0.5);
  assert.equal(pools['forest-spores'].length, 42);
  assert.equal(pools['drafting-dust'].length, 32);
  assert.equal(pools['theater-beam-embers'].length, 42);
  assert.equal(pools['ivory-sunlight'].length, 28);
  assert.equal(pools['hologram-rain'].length, 64);

  const greenSpec = getAtmosphereSpotlightSpec('forest-spores', 1440, 900);
  const orangeSpec = getAtmosphereSpotlightSpec('drafting-dust', 1440, 900);
  const ivorySpec = getAtmosphereSpotlightSpec('ivory-sunlight', 1440, 900);
  const magentaSpec = getAtmosphereSpotlightSpec('hologram-rain', 1440, 900);
  const redSpec = getAtmosphereSpotlightSpec('theater-beam-embers', 1440, 900);

  assert.ok(greenSpec && greenSpec.spriteSize > greenSpec.outerRadius * 2);
  assert.ok(orangeSpec && orangeSpec.spriteSize > orangeSpec.outerRadius * 2);
  assert.ok(ivorySpec && ivorySpec.spriteSize > ivorySpec.outerRadius * 2);
  assert.ok(magentaSpec && magentaSpec.spriteSize > magentaSpec.outerRadius * 2);
  assert.equal(redSpec, null);
});

test('computeTheaterBeamWidth transitions continuously across all 3 red slides without jump discontinuities', () => {
  const viewportWidth = 1440;
  let prev = computeTheaterBeamWidth(8.5, viewportWidth);
  for (let s = 8.51; s <= 12.5; s += 0.01) {
    const next = computeTheaterBeamWidth(s, viewportWidth);
    assert.ok(Math.abs(next - prev) < 3, `Expected smooth beam delta at offset ${s}, got ${Math.abs(next - prev)}`);
    assert.ok(next > viewportWidth * 0.75 && next <= viewportWidth);
    prev = next;
  }

  const wRed1 = computeTheaterBeamWidth(9, viewportWidth);
  const wRed2 = computeTheaterBeamWidth(10, viewportWidth);
  const wRed3 = computeTheaterBeamWidth(11, viewportWidth);
  assert.ok(wRed1 > wRed2 && wRed2 > wRed3);
});

test('stepAtmosphereParticleInPlace scales displacement by dtScale to keep full real-time speed on slow GPUs', () => {
  const p1 = { x: 200, y: 100, vx: -1.5, vy: 8, size: 1.2, alpha: 0.25, phase: 0, length: 20 };
  const p2 = { ...p1 };

  stepAtmosphereParticleInPlace(p1, 'hologram-rain', 1440, 900, 0, 1);
  stepAtmosphereParticleInPlace(p2, 'hologram-rain', 1440, 900, 0, 2);

  assert.equal(p1.x, 198.5);
  assert.equal(p1.y, 108);
  assert.equal(p2.x, 197);
  assert.equal(p2.y, 116);
});
