import test from 'node:test';
import assert from 'node:assert/strict';
import { generateHumanTypingSteps } from './humanTyping';

function createSeededRng(seed = 1337): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('generateHumanTypingSteps ends with 100% exact sentence text with zero typos left', () => {
  const sentences = [
    "i don't like being in the spotlight for too long.",
    'usually people do not give me any attention at all.',
    'but it would also be nice to be truly heard once in a while',
  ];

  const steps = generateHumanTypingSteps(sentences, createSeededRng(42));
  const finalBySentence = ['', '', ''];
  for (const step of steps) {
    finalBySentence[step.sentenceIdx] = step.visibleSlice;
  }

  assert.deepEqual(finalBySentence, sentences);
});

test('generateHumanTypingSteps produces typos, backspaces, inter-sentence pauses, and snappy typing pacing', () => {
  const sentences = [
    'escaping from my own mind was the thing that has let me to enjoy life again.',
    'be it by others, or by my own body, my being will continue to hurt, and that, i cannot stop.',
    'however it may be, favorable, unfavorable, i do not care anymore.',
  ];

  const steps = generateHumanTypingSteps(sentences, createSeededRng(99));
  const typos = steps.filter((s) => s.kind === 'typo');
  const backspaces = steps.filter((s) => s.kind === 'backspace');
  const pauses = steps.filter((s) => s.kind === 'pause');

  assert.ok(typos.length >= 1, 'Expected at least one intentional typo');
  assert.equal(backspaces.length, typos.length, 'Every typo keystroke must be backspaced out');
  assert.equal(pauses.length, sentences.length - 1, 'Expected one pause after every non-final sentence');
  for (const p of pauses) {
    assert.ok(p.delayMs >= 140 && p.delayMs <= 345, `Pause out of expected range: ${p.delayMs}`);
  }

  // Average clean keystroke delay stays crisp & fast like the original typewriter (~20-35ms avg)
  const charSteps = steps.filter((s) => s.kind === 'char');
  const avgDelayMs = charSteps.reduce((acc, s) => acc + s.delayMs, 0) / charSteps.length;
  assert.ok(
    avgDelayMs >= 14 && avgDelayMs <= 42,
    `Average char delay ${avgDelayMs.toFixed(1)}ms should stay fast & snappy`
  );
});
