export interface HumanTypingStep {
  sentenceIdx: number;
  visibleSlice: string;
  delayMs: number;
  kind: 'char' | 'typo' | 'backspace' | 'pause';
  isSpace: boolean;
}

const QWERTY_NEIGHBORS: Record<string, string> = {
  a: 'qwsz',
  b: 'vghn',
  c: 'xdfv',
  d: 'serfcx',
  e: 'wsdr',
  f: 'drtgvc',
  g: 'ftyhbv',
  h: 'gyujnb',
  i: 'ujko',
  j: 'huikmn',
  k: 'jiolm',
  l: 'kop',
  m: 'njk',
  n: 'bhjm',
  o: 'iklp',
  p: 'ol',
  q: 'wa',
  r: 'edft',
  s: 'awedxz',
  t: 'rfgy',
  u: 'yhji',
  v: 'cfgb',
  w: 'qase',
  x: 'zsdc',
  y: 'tghu',
  z: 'asx',
};

export function pickAdjacentKey(char: string, rng: () => number): string {
  const lower = char.toLowerCase();
  const candidates = QWERTY_NEIGHBORS[lower];
  if (!candidates || candidates.length === 0) {
    return lower === 'a' ? 's' : 'a';
  }
  const picked = candidates[Math.floor(rng() * candidates.length) % candidates.length];
  return char !== lower ? picked.toUpperCase() : picked;
}

/**
 * Generates a fast, snappy typewriter keystroke script matching the brisk feel of
 * the previous typewriter while retaining randomized per-visit speed, slight random
 * inter-sentence pauses, and occasional adjacent-key typos + quick backspaces.
 * Final visible text of every sentence is guaranteed 100% accurate with 0 typos left.
 */
export function generateHumanTypingSteps(
  sentences: ReadonlyArray<string>,
  rng: () => number = Math.random
): HumanTypingStep[] {
  const steps: HumanTypingStep[] = [];
  // Fast baseline ~20-31ms/char (~400-580 WPM burst) with natural keystroke jitter
  const baseCharMs = 20 + rng() * 11;

  const sampleCharDelay = (ch: string): number => {
    const jitter = 0.65 + rng() * 0.7;
    let ms = baseCharMs * jitter;
    if (ch === ' ') ms *= 1.15;
    else if (ch === ',' || ch === '.') ms *= 1.35;
    return Math.max(12, Math.round(ms));
  };

  for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
    const target = sentences[sIdx];
    let buffer = '';
    let i = 0;

    while (i < target.length) {
      const ch = target[i];
      const lower = ch.toLowerCase();
      const canTypo =
        lower >= 'a' &&
        lower <= 'z' &&
        i > 0 &&
        i < target.length - 1 &&
        rng() < 0.045;

      if (canTypo) {
        const wrongChar = pickAdjacentKey(ch, rng);
        buffer += wrongChar;
        steps.push({
          sentenceIdx: sIdx,
          visibleSlice: buffer,
          delayMs: sampleCharDelay(wrongChar),
          kind: 'typo',
          isSpace: false,
        });

        // Sometimes type 1 extra character before noticing the mistake
        let extraCount = 0;
        if (i + 1 < target.length && target[i + 1] !== '.' && rng() < 0.35) {
          const nextCh = target[i + 1];
          buffer += nextCh;
          extraCount = 1;
          steps.push({
            sentenceIdx: sIdx,
            visibleSlice: buffer,
            delayMs: sampleCharDelay(nextCh),
            kind: 'typo',
            isSpace: nextCh === ' ',
          });
        }

        // Quick human reaction + rapid backspaces so correction stays punchy
        const noticeDelay = Math.round(70 + rng() * 65);
        const totalDeletes = 1 + extraCount;
        for (let b = 0; b < totalDeletes; b++) {
          buffer = buffer.slice(0, -1);
          steps.push({
            sentenceIdx: sIdx,
            visibleSlice: buffer,
            delayMs: b === 0 ? noticeDelay : Math.round(28 + rng() * 20),
            kind: 'backspace',
            isSpace: true,
          });
        }
      }

      buffer += ch;
      steps.push({
        sentenceIdx: sIdx,
        visibleSlice: buffer,
        delayMs: sampleCharDelay(ch),
        kind: 'char',
        isSpace: ch === ' ',
      });
      i += 1;
    }

    // Slight random pause after finishing each sentence (except after the final sentence)
    if (sIdx < sentences.length - 1) {
      const pauseMs = Math.round(140 + rng() * 200);
      steps.push({
        sentenceIdx: sIdx,
        visibleSlice: buffer,
        delayMs: pauseMs,
        kind: 'pause',
        isSpace: false,
      });
    }
  }

  return steps;
}
