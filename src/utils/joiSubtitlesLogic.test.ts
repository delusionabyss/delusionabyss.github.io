import test from 'node:test';
import assert from 'node:assert/strict';
import { FINAL_ABYSS_PALETTE, PRESENTATION_PALETTES } from './presentationLogic';
import {
  DEFAULT_MIC_LABEL,
  TranslationLruCache,
  computeTimeDomainRms,
  encodePcm16Wav,
  getSubtitleOverlayColors,
  highPassFilter80Hz,
  isHexColorLight,
  mergeFloat32Chunks,
  normalizeMicrophoneDevices,
  resampleAudio,
  sanitizeTranscriptSegment,
  updateNoiseFloor,
} from './joiSubtitlesLogic';

test('normalizeMicrophoneDevices deduplicates audio inputs and ensures Default System Microphone option', () => {
  const normalized = normalizeMicrophoneDevices([
    { deviceId: 'cam-1', kind: 'videoinput', label: 'Webcam' },
    { deviceId: 'default', kind: 'audioinput', label: 'Default - Studio Mic' },
    { deviceId: 'mic-usb-1', kind: 'audioinput', label: 'USB Headset Mic' },
    { deviceId: 'mic-usb-1', kind: 'audioinput', label: 'Duplicate USB Headset Mic' },
    { deviceId: 'mic-unnamed', kind: 'audioinput', label: '' },
  ]);

  assert.equal(normalized.length, 3);
  assert.deepEqual(normalized[0], {
    deviceId: '',
    label: 'Default - Studio Mic',
    isDefault: true,
  });
  assert.deepEqual(normalized[1], {
    deviceId: 'mic-usb-1',
    label: 'USB Headset Mic',
    isDefault: false,
  });
  assert.deepEqual(normalized[2], {
    deviceId: 'mic-unnamed',
    label: 'Microphone 1',
    isDefault: false,
  });

  const empty = normalizeMicrophoneDevices([]);
  assert.deepEqual(empty, [
    {
      deviceId: '',
      label: DEFAULT_MIC_LABEL,
      isDefault: true,
    },
  ]);
});

test('getSubtitleOverlayColors adapts caption colors and outline cleanly per slide palette', () => {
  assert.equal(isHexColorLight('#FFB87A'), true);
  assert.equal(isHexColorLight('#24352B'), false);
  assert.equal(isHexColorLight('#000000'), false);

  const orangeTextColors = getSubtitleOverlayColors(PRESENTATION_PALETTES.orange, false);
  assert.equal(orangeTextColors.primaryColor, '#140802');
  assert.match(orangeTextColors.textShadow, /255, 224, 196/);

  const orangeVideoColors = getSubtitleOverlayColors(FINAL_ABYSS_PALETTE, true);
  assert.equal(orangeVideoColors.primaryColor, '#EAE6DF');
  assert.match(orangeVideoColors.textShadow, /0, 0, 0/);

  const greenColors = getSubtitleOverlayColors(PRESENTATION_PALETTES.green, false);
  assert.equal(greenColors.primaryColor, '#F3F1E8');
  assert.equal(greenColors.sourceColor, '#CBD6C8');

  const purpleColors = getSubtitleOverlayColors(PRESENTATION_PALETTES.magenta, false);
  assert.equal(purpleColors.primaryColor, '#F3EAFF');
  assert.equal(purpleColors.sourceColor, '#D9C2F2');
});

test('sanitizeTranscriptSegment cleans whitespace and strips noise tokens', () => {
  assert.equal(sanitizeTranscriptSegment('  Hello   world!  '), 'Hello world!');
  assert.equal(sanitizeTranscriptSegment('[silence]'), '');
  assert.equal(sanitizeTranscriptSegment('(inaudible)'), '');
  assert.equal(sanitizeTranscriptSegment('  [music]  Welcome everyone  '), 'Welcome everyone');
});

test('adaptive noise floor, chunk merging, 80Hz high-pass, 16kHz resample, and WAV encoding produce valid PCM16 WAV', () => {
  assert.equal(computeTimeDomainRms([]), 0);
  const f1 = updateNoiseFloor(0.002, 0.0005);
  assert.ok(f1 < 0.002);

  const merged = mergeFloat32Chunks(
    [new Float32Array([0.1, -0.1]), new Float32Array([0.2, -0.2])],
    4
  );
  assert.equal(merged.length, 4);

  const sine48k = new Float32Array(4800);
  for (let i = 0; i < sine48k.length; i++) {
    sine48k[i] = 0.08 * Math.sin((2 * Math.PI * 440 * i) / 48000);
  }

  const hp = highPassFilter80Hz(sine48k, 48000);
  assert.equal(hp.length, sine48k.length);

  const down = resampleAudio(sine48k, 48000, 16000);
  assert.equal(down.length, 1600);

  const wav = encodePcm16Wav(sine48k, 48000, 16000);
  assert.equal(wav.byteLength, 44 + 1600 * 2);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
  assert.equal(String.fromCharCode(wav[36], wav[37], wav[38], wav[39]), 'data');
});

test('TranslationLruCache evicts oldest entry when full and refreshes hits', () => {
  const cache = new TranslationLruCache(2);
  cache.set('a', 'ro-a');
  cache.set('b', 'ro-b');
  assert.equal(cache.get('a'), 'ro-a');
  cache.set('c', 'ro-c');
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.get('a'), 'ro-a');
  assert.equal(cache.get('c'), 'ro-c');
  cache.clear();
  assert.equal(cache.size, 0);
});
