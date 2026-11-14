export const SERENITY_PRAYER_SENTENCE =
  'grant me the serenity to accept the things i cannot change. courage to change the things i can. and wisdom to know the difference.';

export const SERENITY_PRAYER_WORDS = SERENITY_PRAYER_SENTENCE.split(' ');

/**
 * Computes a responsive base font size (in CSS px) for the NE repeating prayer panel
 * scaled to both width and height of the active device viewport.
 */
export function computeNeFontSizePx(viewportWidth: number, viewportHeight: number): number {
  const safeW = Math.max(240, viewportWidth);
  const safeH = Math.max(320, viewportHeight);
  const scaled = safeW * 0.017 + safeH * 0.013;
  return Math.round(Math.min(Math.max(19, scaled), 40) * 2) / 2;
}

/**
 * Computes a comfortable, smaller responsive ceiling (in CSS px) for NW/SW/SE
 * prose panels so text remains legible and proportional rather than oversized.
 */
export function computeStaticCornerMaxFontPx(
  viewportWidth: number,
  viewportHeight: number
): number {
  const safeW = Math.max(240, viewportWidth);
  const safeH = Math.max(320, viewportHeight);
  const scaled = safeW * 0.013 + safeH * 0.009;
  return Math.round(Math.min(Math.max(16.5, scaled), 30) * 2) / 2;
}

/**
 * Returns true for tablet and desktop viewports (width >= 768px and not short phone landscape).
 */
export function isDesktopOrTabletViewport(
  viewportWidth: number,
  viewportHeight: number
): boolean {
  return viewportWidth >= 768 && viewportHeight > 520;
}

/**
 * Selects a slightly tighter line-height on short landscape phone screens so all
 * vertically spaced sentences fit cleanly without clipping.
 */
export function computeStaticCornerLineHeight(viewportHeight: number): number {
  return viewportHeight <= 520 ? 1.25 : 1.45;
}

/**
 * Splits corner prose into individual sentences preserving punctuation so they can be
 * spaced vertically across desktop and tablet viewports.
 */
export function splitIntoSentences(text: string): string[] {
  const normalized = text.trim();
  if (!normalized) return [];
  return normalized
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Builds a string consisting of `wordCount` space-separated words by cycling cleanly
 * through `words`. Stops at the exact word count requested.
 */
export function buildRepeatedWordsText(words: ReadonlyArray<string>, wordCount: number): string {
  if (wordCount <= 0 || words.length === 0) return '';
  const out: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    out.push(words[i % words.length]);
  }
  return out.join(' ');
}

/**
 * Binary searches for the largest font size (0.5px increments) in [minPx, maxPx]
 * for which `fits(fontSizePx)` returns true.
 */
export function binarySearchMaxFit(
  minPx: number,
  maxPx: number,
  fits: (fontSizePx: number) => boolean
): number {
  let low = Math.round(minPx * 2);
  let high = Math.round(maxPx * 2);
  let best = low;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = mid / 2;
    if (fits(candidate)) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return best / 2;
}

/**
 * Binary searches for the largest integer count in [minCount, maxCount]
 * for which `fits(count)` returns true.
 */
export function binarySearchMaxWordCount(
  minCount: number,
  maxCount: number,
  fits: (count: number) => boolean
): number {
  if (maxCount < minCount) return 0;
  let low = minCount;
  let high = maxCount;
  let best = 0;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (fits(mid)) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return best;
}
