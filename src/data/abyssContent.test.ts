import test from 'node:test';
import assert from 'node:assert/strict';
import { JULIA_RENDERS_ITEMS, MORE_JULIA_IMAGES } from './abyssContent';

test('MORE_JULIA_IMAGES includes Screenshot_from_2026-12-09_21-56-09 and excludes Julia renders assets', () => {
  const srcs = MORE_JULIA_IMAGES.map((item) => item.src);
  assert.ok(
    srcs.includes('./assets/aistudio/Screenshot_from_2026-12-09_21-56-09_d0f09f20.png')
  );
  assert.equal(srcs.length, 18);
  assert.ok(!srcs.some((s) => s.includes('juliacaramelldansen')));
  assert.ok(!srcs.some((s) => s.includes('julia1stcoverfinal')));
});

test('JULIA_RENDERS_ITEMS lists 5 render images followed by video last and includes Nissan Silvia CC attribution', () => {
  assert.equal(JULIA_RENDERS_ITEMS.length, 6);
  assert.ok(
    !JULIA_RENDERS_ITEMS.some((item) =>
      item.src.includes('Screenshot_from_2026-12-09_21-56-09')
    )
  );

  for (let i = 0; i < 5; i++) {
    assert.equal(JULIA_RENDERS_ITEMS[i].kind, 'image');
  }
  const last = JULIA_RENDERS_ITEMS[JULIA_RENDERS_ITEMS.length - 1];
  assert.equal(last.kind, 'video');
  assert.ok(last.src.endsWith('juliacaramelldansen_efa084dd.mp4'));

  const silviaRender = JULIA_RENDERS_ITEMS.find((item) =>
    item.src.includes('1080p64maxsample16minsampleFASTdenoiseJULIALIGHTINGFIXEDin19SEC_80db914f.png')
  );
  assert.ok(silviaRender?.attribution);
  const fullAttribution = `${silviaRender.attribution.prefix}${silviaRender.attribution.modelUrl}${silviaRender.attribution.middle}${silviaRender.attribution.licenseUrl}${silviaRender.attribution.suffix}`;
  assert.equal(
    fullAttribution,
    '"Nissan Silvia 180sx [Free]" (https://skfb.ly/oREUU) by Black Snow is licensed under Creative Commons Attribution (http://creativecommons.org/licenses/by/4.0/).'
  );
});
