import test from 'node:test';
import assert from 'node:assert/strict';
import { convertSrtToVtt } from './subtitleConverter';

test('convertSrtToVtt converts standard SRT cues into WebVTT', () => {
  const srt = `\uFEFF1\r\n00:00:01,250 --> 00:00:04,500\r\nhello {\\an8}world\r\nsecond line\r\n\r\n2\r\n00:00:05,000 --> 00:00:07,200\r\n<i>stay quiet</i>`;
  const vtt = convertSrtToVtt(srt);

  assert.equal(
    vtt,
    'WEBVTT\n\n00:00:01.250 --> 00:00:04.500\nhello world\nsecond line\n\n00:00:05.000 --> 00:00:07.200\n<i>stay quiet</i>\n'
  );
});

test('convertSrtToVtt normalizes MM:SS,mmm timestamps cleanly', () => {
  const srt = `1\n01:23,456 --> 01:25,000\nmissing hours padded`;
  const vtt = convertSrtToVtt(srt);

  assert.equal(vtt, 'WEBVTT\n\n00:01:23.456 --> 00:01:25.000\nmissing hours padded\n');
});

test('convertSrtToVtt passes through existing WebVTT content', () => {
  const existing = `WEBVTT\n\n00:00:00.500 --> 00:00:02.000\nalready valid`;
  const result = convertSrtToVtt(existing);

  assert.equal(result, `${existing}\n`);
});

test('convertSrtToVtt handles empty input safely', () => {
  assert.equal(convertSrtToVtt('   \r\n  '), 'WEBVTT\n\n');
});
