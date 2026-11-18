import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAtmosphereParticles,
  getEffectKindForTheme,
  stepAtmosphereParticle,
} from './slideAtmosphere';

test('getEffectKindForTheme maps each presentation section to its bespoke visual effect', () => {
  assert.equal(getEffectKindForTheme('green'), 'forest-spores');
  assert.equal(getEffectKindForTheme('orange'), 'drafting-dust');
  assert.equal(getEffectKindForTheme('red'), 'theater-beam-embers');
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
