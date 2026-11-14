import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SERENITY_PRAYER_WORDS,
  computeNeFontSizePx,
  computeStaticCornerMaxFontPx,
  computeStaticCornerLineHeight,
  isDesktopOrTabletViewport,
  splitIntoSentences,
  buildRepeatedWordsText,
  binarySearchMaxFit,
  binarySearchMaxWordCount,
} from './cornerFit';

test('computeNeFontSizePx scales proportionally across mobile, tablet, laptop, and desktop viewports', () => {
  const mobile = computeNeFontSizePx(390, 844);
  const tablet = computeNeFontSizePx(768, 1024);
  const desktop = computeNeFontSizePx(1440, 900);
  const ultrawide = computeNeFontSizePx(2560, 1440);

  assert.ok(mobile >= 19 && mobile <= 24, `expected mobile ~19-24, got ${mobile}`);
  assert.ok(tablet > mobile, `tablet (${tablet}) should exceed mobile (${mobile})`);
  assert.ok(desktop > tablet, `desktop (${desktop}) should exceed tablet (${tablet})`);
  assert.equal(ultrawide, 40, 'clamps gracefully at 40px upper bound');
});

test('computeStaticCornerMaxFontPx keeps NW/SW/SE compact and device-scaled', () => {
  const mobile = computeStaticCornerMaxFontPx(390, 844);
  const tablet = computeStaticCornerMaxFontPx(768, 1024);
  const desktop = computeStaticCornerMaxFontPx(1440, 900);
  const ultrawide = computeStaticCornerMaxFontPx(2560, 1440);

  assert.ok(mobile >= 16 && mobile <= 18, `expected mobile ~16.5, got ${mobile}`);
  assert.ok(tablet > mobile && desktop > tablet);
  assert.ok(desktop <= 28, `expected compact desktop size <= 28, got ${desktop}`);
  assert.equal(ultrawide, 30, 'clamps cleanly at 30px upper bound');
});

test('computeStaticCornerLineHeight tightens slightly on short phone landscape', () => {
  assert.equal(computeStaticCornerLineHeight(390), 1.25);
  assert.equal(computeStaticCornerLineHeight(844), 1.45);
});

test('isDesktopOrTabletViewport excludes phones (portrait and landscape) and includes tablets and desktops', () => {
  assert.equal(isDesktopOrTabletViewport(390, 844), false);
  assert.equal(isDesktopOrTabletViewport(844, 390), false);
  assert.equal(isDesktopOrTabletViewport(667, 375), false);
  assert.equal(isDesktopOrTabletViewport(768, 1024), true);
  assert.equal(isDesktopOrTabletViewport(1024, 768), true);
  assert.equal(isDesktopOrTabletViewport(1440, 900), true);
});

test('splitIntoSentences breaks prose into sentences preserving final sentence', () => {
  const sentences = splitIntoSentences('first sentence. second. last sentence without period');
  assert.deepEqual(sentences, [
    'first sentence.',
    'second.',
    'last sentence without period',
  ]);
  assert.deepEqual(splitIntoSentences('   '), []);
});

test('buildRepeatedWordsText cycles words accurately and handles zero cleanly', () => {
  assert.equal(buildRepeatedWordsText(SERENITY_PRAYER_WORDS, 0), '');
  assert.equal(buildRepeatedWordsText(SERENITY_PRAYER_WORDS, 4), 'grant me the serenity');
  const firstPlusOne = buildRepeatedWordsText(
    SERENITY_PRAYER_WORDS,
    SERENITY_PRAYER_WORDS.length + 1
  );
  assert.ok(firstPlusOne.endsWith('difference. grant'));
});

test('binarySearchMaxFit finds exact 0.5px threshold without exceeding bound', () => {
  const result = binarySearchMaxFit(12, 80, (px) => px <= 33.5);
  assert.equal(result, 33.5);

  const clampedMin = binarySearchMaxFit(14, 60, () => false);
  assert.equal(clampedMin, 14);
});

test('binarySearchMaxWordCount stops at exact last word that fits panel height', () => {
  const count = binarySearchMaxWordCount(1, 500, (n) => n <= 187);
  assert.equal(count, 187);

  const zero = binarySearchMaxWordCount(1, 50, () => false);
  assert.equal(zero, 0);
});
