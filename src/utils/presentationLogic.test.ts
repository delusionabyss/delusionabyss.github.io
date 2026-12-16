import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOWNWARD_PURPLE_PALETTES,
  DOWNWARD_PURPLE_SLIDES_COUNT,
  FINAL_ABYSS_PALETTE,
  FINAL_PRESENTATION_SLIDE_INDEX,
  HONORABLE_MENTIONS_SLIDE_INDEX,
  INTRO_PRESENTATION_SLIDE_INDEX,
  PRESENTATION_PALETTES,
  PURPLE_ONE_SLIDE_INDEX,
  PURPLE_TWO_SLIDE_INDEX,
  RED_TWO_SLIDE_INDEX,
  RELATE_SLIDE_INDEX,
  TOTAL_PRESENTATION_SLIDES,
  VIDEO_SLIDE_INDICES,
  buildByteRangePlan,
  clampPresentationSlideIndex,
  clampVerticalDepth,
  computeFadeInMultiplier,
  computeHexContrastRatio,
  computeLoadProgressPercent,
  computeNormalizedMusicVolume,
  getBackdropPaletteForSlideIndex,
  getInterpolatedPaletteForDrag,
  getPaletteForSlideIndex,
  getThemeForSlideIndex,
  interpolateCssColor,
  interpolateHexColor,
  isIntroSlideIndex,
  isVideoPauseToggleKey,
  movePresentationCoord,
  nextVideoPauseStateForKey,
  parseContentRangeHeader,
  shouldMountSlideInWindow,
  shouldPlayPresentationMusic,
  shouldShowPresentationArrows,
} from './presentationLogic';

test('presentation spans 18 horizontal slides: black intro, 3+1 green/orange/red sections, 2 ivory slides, and purple finale anchored on 5 downwards panels', () => {
  assert.equal(TOTAL_PRESENTATION_SLIDES, 18);
  assert.equal(INTRO_PRESENTATION_SLIDE_INDEX, 0);
  assert.equal(HONORABLE_MENTIONS_SLIDE_INDEX, 13);
  assert.equal(RELATE_SLIDE_INDEX, 14);
  assert.equal(PURPLE_ONE_SLIDE_INDEX, 15);
  assert.equal(PURPLE_TWO_SLIDE_INDEX, 16);
  assert.equal(DOWNWARD_PURPLE_SLIDES_COUNT, 5);
  assert.deepEqual([...VIDEO_SLIDE_INDICES], [4, 8, 12, 17]);
  assert.equal(isIntroSlideIndex(0), true);
  assert.equal(isIntroSlideIndex(1), false);

  // Green (slides 2-4 + video 5 -> indices 1..4)
  for (const idx of [1, 2, 3, 4]) {
    assert.equal(getThemeForSlideIndex(idx), 'green');
  }
  // Yellow / light orange (slides 6-8 + video 9 -> indices 5..8)
  for (const idx of [5, 6, 7, 8]) {
    assert.equal(getThemeForSlideIndex(idx), 'orange');
  }
  // Red (slides 10-12 + video 13 -> indices 9..12)
  for (const idx of [9, 10, 11, 12]) {
    assert.equal(getThemeForSlideIndex(idx), 'red');
  }
  // Ivory (slides 14-15 -> indices 13..14)
  assert.equal(getThemeForSlideIndex(13), 'ivory');
  assert.equal(getThemeForSlideIndex(14), 'ivory');
  // Purple (slides 16-17 + video 18 -> indices 15..17)
  for (const idx of [15, 16, 17]) {
    assert.equal(getThemeForSlideIndex(idx), 'magenta');
  }
});

test('every section palette and downward Blade Runner palette achieves AAA readability', () => {
  for (const palette of [
    ...Object.values(PRESENTATION_PALETTES),
    ...DOWNWARD_PURPLE_PALETTES,
    FINAL_ABYSS_PALETTE,
  ]) {
    const primaryContrast = computeHexContrastRatio(palette.backgroundHex, palette.textHex);
    const mutedContrast = computeHexContrastRatio(palette.backgroundHex, palette.mutedTextHex);
    assert.ok(
      primaryContrast >= 7.0,
      `${palette.theme} (${palette.backgroundHex}) primary contrast ${primaryContrast.toFixed(2)} should be >= 7.0`
    );
    assert.ok(
      mutedContrast >= 4.5,
      `${palette.theme} (${palette.backgroundHex}) muted contrast ${mutedContrast.toFixed(2)} should be >= 4.5`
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

  assert.equal(getPaletteForSlideIndex(INTRO_PRESENTATION_SLIDE_INDEX).backgroundHex, '#000000');
  assert.equal(getPaletteForSlideIndex(INTRO_PRESENTATION_SLIDE_INDEX).textHex, '#EAE6DF');
  assert.equal(getPaletteForSlideIndex(13).backgroundHex, '#F3EEE1');
  assert.equal(getPaletteForSlideIndex(14).backgroundHex, '#F3EEE1');
  assert.equal(getPaletteForSlideIndex(15).backgroundHex, '#46225E');
  assert.equal(getPaletteForSlideIndex(16).backgroundHex, '#46225E');
  assert.equal(getPaletteForSlideIndex(FINAL_PRESENTATION_SLIDE_INDEX).backgroundHex, '#000000');
  assert.equal(getPaletteForSlideIndex(FINAL_PRESENTATION_SLIDE_INDEX).textHex, '#EAE6DF');
});

test('2D presentation coordinate logic restricts vertical travel to Relate (0..1) and Purple Slide 1 (0..5) and prevents sideways escape while descended', () => {
  assert.equal(clampVerticalDepth(0, 3), 0);
  assert.equal(clampVerticalDepth(RED_TWO_SLIDE_INDEX, -1), 0);
  assert.equal(clampVerticalDepth(RED_TWO_SLIDE_INDEX, 1), 1);
  assert.equal(clampVerticalDepth(RED_TWO_SLIDE_INDEX, 4), 1);
  assert.equal(clampVerticalDepth(RELATE_SLIDE_INDEX, -1), 0);
  assert.equal(clampVerticalDepth(RELATE_SLIDE_INDEX, 1), 1);
  assert.equal(clampVerticalDepth(RELATE_SLIDE_INDEX, 4), 1);
  assert.equal(clampVerticalDepth(PURPLE_ONE_SLIDE_INDEX, -2), 0);
  assert.equal(clampVerticalDepth(PURPLE_ONE_SLIDE_INDEX, 3), 3);
  assert.equal(clampVerticalDepth(PURPLE_ONE_SLIDE_INDEX, 9), 5);

  // Moving down on a non-branching slide does nothing
  assert.deepEqual(movePresentationCoord(13, 0, 1, 0), { activeIndex: 13, verticalDepth: 0 });
  // Stepping down from Red Slide 2 ("life is all about perspective...") descends to row 1 and blocks sideways escape
  assert.deepEqual(movePresentationCoord(RED_TWO_SLIDE_INDEX, 0, 1, 0), {
    activeIndex: RED_TWO_SLIDE_INDEX,
    verticalDepth: 1,
  });
  assert.deepEqual(movePresentationCoord(RED_TWO_SLIDE_INDEX, 1, 0, 1), {
    activeIndex: RED_TWO_SLIDE_INDEX,
    verticalDepth: 1,
  });
  assert.deepEqual(movePresentationCoord(RED_TWO_SLIDE_INDEX, 1, -1, 0), {
    activeIndex: RED_TWO_SLIDE_INDEX,
    verticalDepth: 0,
  });
  // Stepping down from "who do you relate to?" descends to "feel free to ask questions!" (row 1)
  assert.deepEqual(movePresentationCoord(RELATE_SLIDE_INDEX, 0, 1, 0), {
    activeIndex: RELATE_SLIDE_INDEX,
    verticalDepth: 1,
  });
  // Sideways movement from "feel free to ask questions!" cannot jump onto Purple Slide 1 or back to Honorables
  assert.deepEqual(movePresentationCoord(RELATE_SLIDE_INDEX, 1, 0, 1), {
    activeIndex: RELATE_SLIDE_INDEX,
    verticalDepth: 1,
  });
  assert.deepEqual(movePresentationCoord(RELATE_SLIDE_INDEX, 1, 0, -1), {
    activeIndex: RELATE_SLIDE_INDEX,
    verticalDepth: 1,
  });
  // Ascending back to "who do you relate to?" unlocks stepping right into Purple Slide 1
  assert.deepEqual(movePresentationCoord(RELATE_SLIDE_INDEX, 1, -1, 0), {
    activeIndex: RELATE_SLIDE_INDEX,
    verticalDepth: 0,
  });
  assert.deepEqual(movePresentationCoord(RELATE_SLIDE_INDEX, 0, 0, 1), {
    activeIndex: PURPLE_ONE_SLIDE_INDEX,
    verticalDepth: 0,
  });
  // Stepping down from Purple Slide 1 descends sequentially 0 -> 1 -> ... -> 5
  assert.deepEqual(movePresentationCoord(PURPLE_ONE_SLIDE_INDEX, 0, 1, 0), {
    activeIndex: PURPLE_ONE_SLIDE_INDEX,
    verticalDepth: 1,
  });
  assert.deepEqual(movePresentationCoord(PURPLE_ONE_SLIDE_INDEX, 5, 1, 0), {
    activeIndex: PURPLE_ONE_SLIDE_INDEX,
    verticalDepth: 5,
  });
  // Sideways movement while inside vertical panels (depth > 0) stays locked on the vertical shaft
  assert.deepEqual(movePresentationCoord(PURPLE_ONE_SLIDE_INDEX, 2, 0, 1), {
    activeIndex: PURPLE_ONE_SLIDE_INDEX,
    verticalDepth: 2,
  });
  assert.deepEqual(movePresentationCoord(PURPLE_ONE_SLIDE_INDEX, 2, 0, -1), {
    activeIndex: PURPLE_ONE_SLIDE_INDEX,
    verticalDepth: 2,
  });
  // Ascending back to row 0 unlocks moving to Purple Slide 2
  assert.deepEqual(movePresentationCoord(PURPLE_ONE_SLIDE_INDEX, 1, -1, 0), {
    activeIndex: PURPLE_ONE_SLIDE_INDEX,
    verticalDepth: 0,
  });
  assert.deepEqual(movePresentationCoord(PURPLE_ONE_SLIDE_INDEX, 0, 0, 1), {
    activeIndex: PURPLE_TWO_SLIDE_INDEX,
    verticalDepth: 0,
  });
});

test('computeNormalizedMusicVolume equalizes tracks with varying LUFS to video-matched loudness (-17.1 LUFS)', () => {
  const lufsValues = [-7.1, -7.6, -8.3, -17.1, -18.3, -19.9];
  const normalizedGains = lufsValues.map((lufs) => computeNormalizedMusicVolume(lufs));

  const outputLoudness = lufsValues.map(
    (lufs, idx) => lufs + 20 * Math.log10(normalizedGains[idx])
  );

  for (let i = 0; i < outputLoudness.length; i++) {
    assert.ok(
      Math.abs(outputLoudness[i] - -17.1) < 0.05,
      `track ${i} output loudness ${outputLoudness[i].toFixed(2)} LUFS should match -17.1 LUFS`
    );
  }

  assert.equal(computeNormalizedMusicVolume(-18.3), 1.1482);
});

test('computeFadeInMultiplier ramps smoothly from silence (0) to full target (1)', () => {
  assert.equal(computeFadeInMultiplier(0, 2500), 0);
  assert.equal(computeFadeInMultiplier(-100, 2500), 0);
  const mid = computeFadeInMultiplier(1250, 2500);
  assert.ok(mid > 0.2 && mid < 0.4, `midpoint fade multiplier ${mid} should swell gently`);
  assert.equal(computeFadeInMultiplier(2500, 2500), 1);
  assert.equal(computeFadeInMultiplier(4000, 2500), 1);
});

test('background music plays only on colored slides and on-screen arrows stay disabled', () => {
  const expectedMusic = [
    false, // 1: black intro
    true,  // 2: green 1
    true,  // 3: green 2
    true,  // 4: green 3
    false, // 5: video 1
    true,  // 6: orange 1
    true,  // 7: orange 2
    true,  // 8: orange 3
    false, // 9: video 2
    true,  // 10: red 1
    true,  // 11: red 2
    true,  // 12: red 3
    false, // 13: video 3
    true,  // 14: ivory honorable mentions
    true,  // 15: ivory question
    true,  // 16: purple 1 (+ 5 downward)
    true,  // 17: purple 2
    false, // 18: video 4
  ];

  assert.equal(expectedMusic.length, TOTAL_PRESENTATION_SLIDES);
  expectedMusic.forEach((expected, index) => {
    assert.equal(shouldPlayPresentationMusic(index), expected, `music slide ${index + 1}`);
    assert.equal(shouldShowPresentationArrows(index), false, `no on-screen arrows slide ${index + 1}`);
  });
});

test('k key toggles video pause state only on video slides and ignores modifiers', () => {
  assert.equal(isVideoPauseToggleKey('k'), true);
  assert.equal(isVideoPauseToggleKey('K'), true);
  assert.equal(isVideoPauseToggleKey('k', true), false);
  assert.equal(isVideoPauseToggleKey('Space'), false);

  for (const vIdx of VIDEO_SLIDE_INDICES) {
    assert.equal(nextVideoPauseStateForKey('k', vIdx, false), true);
    assert.equal(nextVideoPauseStateForKey('K', vIdx, true), false);
    assert.equal(nextVideoPauseStateForKey('k', vIdx, false, true), false);
  }

  assert.equal(nextVideoPauseStateForKey('k', 0, false), false);
  assert.equal(nextVideoPauseStateForKey('k', 5, false), false);
  assert.equal(nextVideoPauseStateForKey('k', 13, false), false);
  assert.equal(nextVideoPauseStateForKey('k', 15, false), false);
});

test('virtualization mounts at most radius=1 neighbors and clamps indices cleanly', () => {
  assert.equal(clampPresentationSlideIndex(-3), 0);
  assert.equal(clampPresentationSlideIndex(99), 17);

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

test('getBackdropPaletteForSlideIndex uses pure black on intro/videos and image-matched backdrops for downward Blade Runner panels', () => {
  for (const blackIndex of [INTRO_PRESENTATION_SLIDE_INDEX, ...VIDEO_SLIDE_INDICES]) {
    assert.equal(getBackdropPaletteForSlideIndex(blackIndex).backgroundHex, '#000000');
    assert.equal(getBackdropPaletteForSlideIndex(blackIndex).textHex, '#EAE6DF');
  }
  assert.equal(getBackdropPaletteForSlideIndex(1).backgroundHex, '#24352B');
  assert.equal(getBackdropPaletteForSlideIndex(5).backgroundHex, '#FFB87A');
  assert.equal(getBackdropPaletteForSlideIndex(9).backgroundHex, '#5A2226');
  assert.equal(getBackdropPaletteForSlideIndex(13).backgroundHex, '#F3EEE1');
  assert.equal(getBackdropPaletteForSlideIndex(14).backgroundHex, '#F3EEE1');
  assert.equal(getBackdropPaletteForSlideIndex(15, 0).backgroundHex, '#46225E');
  assert.equal(getBackdropPaletteForSlideIndex(15, 1).backgroundHex, '#15202B');
  assert.equal(getBackdropPaletteForSlideIndex(15, 2).backgroundHex, '#33270F');
  assert.equal(getBackdropPaletteForSlideIndex(15, 3).backgroundHex, '#4E4A43');
  assert.equal(getBackdropPaletteForSlideIndex(15, 4).backgroundHex, '#6E3A16');
  assert.equal(getBackdropPaletteForSlideIndex(15, 5).backgroundHex, '#4F5549');
  assert.equal(getBackdropPaletteForSlideIndex(16).backgroundHex, '#46225E');
});

test('interpolateHexColor, interpolateCssColor, and getInterpolatedPaletteForDrag blend colors smoothly in 2D', () => {
  assert.equal(interpolateHexColor('#000000', '#24352B', 0), '#000000');
  assert.equal(interpolateHexColor('#000000', '#24352B', 1), '#24352B');
  assert.equal(interpolateHexColor('#000000', '#24352B', 0.5), '#121B16');
  assert.equal(interpolateHexColor('#000000', '#FFFFFF', 2), '#FFFFFF');
  assert.equal(
    interpolateCssColor('rgba(0, 0, 0, 0.8)', 'rgba(100, 200, 50, 0.4)', 0.5),
    'rgba(50, 100, 25, 0.6)'
  );

  // Horizontal drag clamped at boundary and blended smoothly into green
  assert.equal(getInterpolatedPaletteForDrag(0, 200, 1000).backgroundHex, '#000000');
  const midpoint = getInterpolatedPaletteForDrag(0, -275, 1000);
  assert.equal(midpoint.backgroundHex, '#121B16');

  // Vertical drag on Purple Slide 1 blends smoothly between #46225E (row 0) and #15202B (row 1)
  const downwardBlend = getInterpolatedPaletteForDrag(PURPLE_ONE_SLIDE_INDEX, 0, 1440, 0, -247.5, 900);
  assert.equal(
    downwardBlend.backgroundHex,
    interpolateHexColor('#46225E', '#15202B', 0.5)
  );
  // Dragging down at bottom panel (row 5) clamps cleanly at #4F5549
  assert.equal(
    getInterpolatedPaletteForDrag(PURPLE_ONE_SLIDE_INDEX, 0, 1440, 5, -180, 900).backgroundHex,
    '#4F5549'
  );
});

test('global volume helpers clamp safely to [0, 2] and scale track loudness up to 200%', async () => {
  const {
    DEFAULT_PRESENTATION_VOLUME,
    MAX_PRESENTATION_VOLUME,
    VOLUME_SLIDER_IDLE_HIDE_MS,
    clampPresentationVolume,
    computeEffectiveAudioVolume,
  } = await import('./presentationLogic');

  assert.equal(VOLUME_SLIDER_IDLE_HIDE_MS, 3000);
  assert.equal(DEFAULT_PRESENTATION_VOLUME, 1);
  assert.equal(MAX_PRESENTATION_VOLUME, 2);
  assert.equal(clampPresentationVolume(-0.4), 0);
  assert.equal(clampPresentationVolume(1.5), 1.5);
  assert.equal(clampPresentationVolume(2.5), 2);
  assert.equal(clampPresentationVolume(0.65), 0.65);
  assert.equal(clampPresentationVolume(Number.NaN), 1);

  assert.equal(computeEffectiveAudioVolume(0.3162, 0), 0);
  assert.equal(computeEffectiveAudioVolume(0.3162, 0.5), 0.1581);
  assert.equal(computeEffectiveAudioVolume(0.3162, 2), 0.6324);
  assert.equal(computeEffectiveAudioVolume(1, 2), 2);
  assert.equal(computeEffectiveAudioVolume(1.3804, 1), 1.3804);
  assert.equal(computeEffectiveAudioVolume(1.3804, 2), 2.7608);
});

test('getDragBackdropTarget returns baseHex, adjacent targetHex, and clamped opacity progress for GPU crossfading', async () => {
  const { getDragBackdropTarget } = await import('./presentationLogic');

  assert.deepEqual(getDragBackdropTarget(0, 200, 1000), {
    baseHex: '#000000',
    targetHex: '#000000',
    progress: 0,
  });

  const horiz = getDragBackdropTarget(0, -275, 1000);
  assert.equal(horiz.baseHex, '#000000');
  assert.equal(horiz.targetHex, '#24352B');
  assert.equal(Number(horiz.progress.toFixed(2)), 0.5);

  const vert = getDragBackdropTarget(PURPLE_ONE_SLIDE_INDEX, 0, 1440, 0, -247.5, 900);
  assert.equal(vert.baseHex, '#46225E');
  assert.equal(vert.targetHex, '#15202B');
  assert.equal(Number(vert.progress.toFixed(2)), 0.5);
});

test('computeCachedImageDimensions preserves aspect ratio, avoids upscaling, and handles invalid inputs', async () => {
  const { computeCachedImageDimensions } = await import('./presentationImageCache');

  assert.deepEqual(computeCachedImageDimensions(800, 600, 1200), {
    width: 800,
    height: 600,
    shouldResize: false,
  });
  assert.deepEqual(computeCachedImageDimensions(2560, 1440, 400), {
    width: 400,
    height: 225,
    shouldResize: true,
  });
  assert.deepEqual(computeCachedImageDimensions(900, 1800, 900), {
    width: 450,
    height: 900,
    shouldResize: true,
  });
  assert.deepEqual(computeCachedImageDimensions(0, -10, 400), {
    width: 1,
    height: 1,
    shouldResize: false,
  });
});

test('getAudioMimeTypeForPath maps .ogg and .mp3 presentation tracks to proper MIME types', async () => {
  const { getAudioMimeTypeForPath } = await import('./presentationLogic');

  assert.equal(getAudioMimeTypeForPath('./assets/aistudio/red_7ae1b541.ogg'), 'audio/ogg');
  assert.equal(getAudioMimeTypeForPath('./assets/aistudio/green_42f9f2e6.mp3'), 'audio/mpeg');
  assert.equal(getAudioMimeTypeForPath('./assets/aistudio/red_7ae1b541.ogg?v=1'), 'audio/ogg');
});
