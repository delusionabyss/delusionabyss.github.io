import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FINAL_ABYSS_PALETTE,
  FINAL_PRESENTATION_SLIDE_INDEX,
  PRESENTATION_PALETTES,
  TOTAL_PRESENTATION_SLIDES,
  VIDEO_SLIDE_INDICES,
  buildByteRangePlan,
  clampPresentationSlideIndex,
  computeHexContrastRatio,
  computeLoadProgressPercent,
  computeNormalizedMusicVolume,
  getPaletteForSlideIndex,
  getThemeForSlideIndex,
  parseContentRangeHeader,
  shouldMountSlideInWindow,
  shouldPlayPresentationMusic,
  shouldShowPresentationArrows,
} from './presentationLogic';

test('presentation spans 12 slides grouped into 4 three-slide color themes', () => {
  assert.equal(TOTAL_PRESENTATION_SLIDES, 12);
  assert.deepEqual([...VIDEO_SLIDE_INDICES], [2, 5, 8, 11]);

  assert.equal(getThemeForSlideIndex(0), 'green');
  assert.equal(getThemeForSlideIndex(1), 'green');
  assert.equal(getThemeForSlideIndex(2), 'green');

  assert.equal(getThemeForSlideIndex(3), 'orange');
  assert.equal(getThemeForSlideIndex(4), 'orange');
  assert.equal(getThemeForSlideIndex(5), 'orange');

  assert.equal(getThemeForSlideIndex(6), 'red');
  assert.equal(getThemeForSlideIndex(7), 'red');
  assert.equal(getThemeForSlideIndex(8), 'red');

  assert.equal(getThemeForSlideIndex(9), 'magenta');
  assert.equal(getThemeForSlideIndex(10), 'magenta');
  assert.equal(getThemeForSlideIndex(11), 'magenta');
});

test('every section palette achieves AAA readability with crisp light orange readability and pure black slide 12', () => {
  for (const palette of [...Object.values(PRESENTATION_PALETTES), FINAL_ABYSS_PALETTE]) {
    const primaryContrast = computeHexContrastRatio(palette.backgroundHex, palette.textHex);
    const mutedContrast = computeHexContrastRatio(palette.backgroundHex, palette.mutedTextHex);
    assert.ok(
      primaryContrast >= 7.0,
      `${palette.theme} primary contrast ${primaryContrast.toFixed(2)} should be >= 7.0`
    );
    assert.ok(
      mutedContrast >= 4.5,
      `${palette.theme} muted contrast ${mutedContrast.toFixed(2)} should be >= 4.5`
    );
  }

  const orangeContrast = computeHexContrastRatio(
    PRESENTATION_PALETTES.orange.backgroundHex,
    PRESENTATION_PALETTES.orange.textHex
  );
  assert.ok(
    orangeContrast >= 10.0,
    `light orange contrast ${orangeContrast.toFixed(2)} should be >= 10.0 for effortless legibility`
  );

  // Slides 10-11 use Blade Runner purple; Slide 12 switches to pure #000000 abyss
  assert.equal(getPaletteForSlideIndex(9).backgroundHex, '#46225E');
  assert.equal(getPaletteForSlideIndex(10).backgroundHex, '#46225E');
  assert.equal(getPaletteForSlideIndex(FINAL_PRESENTATION_SLIDE_INDEX).backgroundHex, '#000000');
  assert.equal(getPaletteForSlideIndex(FINAL_PRESENTATION_SLIDE_INDEX).textHex, '#EAE6DF');
});

test('computeNormalizedMusicVolume equalizes tracks with varying LUFS to video-matched loudness (-17.1 LUFS)', () => {
  const lufsValues = [-7.1, -7.6, -8.3, -17.1];
  const normalizedGains = lufsValues.map((lufs) => computeNormalizedMusicVolume(lufs));

  // Perceived output LUFS = inputLufs + 20 * log10(gain)
  const outputLoudness = lufsValues.map(
    (lufs, idx) => lufs + 20 * Math.log10(normalizedGains[idx])
  );

  for (let i = 0; i < outputLoudness.length; i++) {
    assert.ok(
      Math.abs(outputLoudness[i] - -17.1) < 0.05,
      `track ${i} output loudness ${outputLoudness[i].toFixed(2)} LUFS should match -17.1 LUFS`
    );
  }
});

test('background music and arrow controls appear only on text slides and are omitted on video slides 3, 6, 9, 12', () => {
  const expectedOnTextSlides = [
    true,  // 1
    true,  // 2
    false, // 3 (video)
    true,  // 4
    true,  // 5
    false, // 6 (video)
    true,  // 7
    true,  // 8
    false, // 9 (video)
    true,  // 10
    true,  // 11
    false, // 12 (video)
  ];

  expectedOnTextSlides.forEach((expected, index) => {
    assert.equal(shouldPlayPresentationMusic(index), expected, `music slide ${index + 1}`);
    assert.equal(shouldShowPresentationArrows(index), expected, `arrows slide ${index + 1}`);
  });
});

test('virtualization mounts at most radius=1 neighbors and clamps indices cleanly', () => {
  assert.equal(clampPresentationSlideIndex(-3), 0);
  assert.equal(clampPresentationSlideIndex(99), 11);

  for (let active = 0; active < TOTAL_PRESENTATION_SLIDES; active++) {
    const mountedVideos = VIDEO_SLIDE_INDICES.filter((vIdx) =>
      shouldMountSlideInWindow(vIdx, active, 1)
    );
    assert.ok(
      mountedVideos.length <= 1,
      `active slide ${active + 1} mounted ${mountedVideos.length} video elements; expected <= 1`
    );
  }
});

test('computeLoadProgressPercent caps cleanly at 99 until all assets finish and 100 after completion', () => {
  assert.equal(computeLoadProgressPercent(0, 0, 0, 0), 100);
  assert.equal(computeLoadProgressPercent(500, 1000, 1, 4), 50);
  assert.equal(computeLoadProgressPercent(1000, 1000, 3, 4), 99);
  assert.equal(computeLoadProgressPercent(1000, 1000, 4, 4), 100);
  assert.equal(computeLoadProgressPercent(0, 0, 2, 4), 50);
});

test('parseContentRangeHeader and buildByteRangePlan split 37MB+ assets safely below 32MB proxy caps', () => {
  assert.deepEqual(parseContentRangeHeader('bytes 0-6291455/37077771'), {
    start: 0,
    end: 6291455,
    total: 37077771,
  });
  assert.equal(parseContentRangeHeader('bytes */37077771'), null);
  assert.equal(parseContentRangeHeader(null), null);

  const plan = buildByteRangePlan(37077771, 6 * 1024 * 1024);
  assert.equal(plan.length, 6);
  assert.deepEqual(plan[0], { start: 0, end: 6 * 1024 * 1024 - 1 });
  assert.deepEqual(plan[plan.length - 1], {
    start: 5 * 6 * 1024 * 1024,
    end: 37077770,
  });
});
