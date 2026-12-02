import { PresentationPalette } from './presentationLogic';

export interface MicrophoneDeviceOption {
  deviceId: string;
  label: string;
  isDefault: boolean;
}

export const DEFAULT_MIC_LABEL = 'Default System Microphone';

/**
 * Exact JOI Subtitles 3.0 live audio segmentation & adaptive VAD tuning.
 */
export const JOI_AUDIO_CONFIG = {
  scriptBufferSize: 2048,
  speechRmsThreshold: 0.0009,
  preRollMaxChunks: 4,
  minSpeechSeconds: 0.3,
  pauseSilenceMs: 220,
  softDipSplitSeconds: 1.25,
  maxContinuousSpeechSeconds: 2.15,
  maxConcurrentUploads: 3,
} as const;

export interface MediaDeviceLike {
  deviceId: string;
  kind: string;
  label: string;
}

/**
 * Normalizes raw browser MediaDeviceInfo records into unique audioinput options,
 * preserving "Default System Microphone" and assigning clean numbered labels if
 * device labels are hidden before mic permission is granted.
 */
export function normalizeMicrophoneDevices(
  devices: readonly MediaDeviceLike[]
): MicrophoneDeviceOption[] {
  const result: MicrophoneDeviceOption[] = [];
  const seenIds = new Set<string>();
  let fallbackIndex = 1;

  for (const device of devices) {
    if (device.kind !== 'audioinput') continue;
    const rawId = (device.deviceId ?? '').trim();
    const isDefault = rawId === '' || rawId === 'default';
    const normalizedId = isDefault ? '' : rawId;

    if (seenIds.has(normalizedId)) continue;
    seenIds.add(normalizedId);

    const rawLabel = (device.label ?? '').trim();
    const label = rawLabel
      ? rawLabel
      : isDefault
        ? DEFAULT_MIC_LABEL
        : `Microphone ${fallbackIndex++}`;

    result.push({
      deviceId: normalizedId,
      label,
      isDefault,
    });
  }

  if (!seenIds.has('')) {
    result.unshift({
      deviceId: '',
      label: DEFAULT_MIC_LABEL,
      isDefault: true,
    });
  }

  return result;
}

export function isHexColorLight(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  const lum = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return lum > 0.42;
}

export interface SubtitleOverlayColors {
  primaryColor: string;
  sourceColor: string;
  textShadow: string;
  sourceTextShadow: string;
}

/**
 * Computes slide-adaptive JOI subtitle colors and high-contrast outline/glow
 * so transparent captions stay effortlessly legible across dark monochrome,
 * green, light orange, red, purple, and full-screen video backdrops.
 */
export function getSubtitleOverlayColors(
  palette: PresentationPalette,
  isVideoActive: boolean
): SubtitleOverlayColors {
  const lightBg = !isVideoActive && isHexColorLight(palette.backgroundHex);

  if (lightBg) {
    return {
      primaryColor: palette.textHex,
      sourceColor: palette.mutedTextHex,
      textShadow:
        '0 1px 8px rgba(255, 224, 196, 0.92), 0 0 2px rgba(255, 236, 218, 0.95)',
      sourceTextShadow: '0 1px 3px rgba(255, 224, 196, 0.72)',
    };
  }

  return {
    primaryColor: palette.textHex,
    sourceColor: palette.mutedTextHex,
    textShadow: isVideoActive
      ? '0 2px 12px rgba(0, 0, 0, 0.96), 0 0 4px rgba(0, 0, 0, 0.96), 1px 1px 0 rgba(0, 0, 0, 0.92), -1px -1px 0 rgba(0, 0, 0, 0.92)'
      : '0 2px 10px rgba(0, 0, 0, 0.72), 0 0 3px rgba(0, 0, 0, 0.55)',
    sourceTextShadow: isVideoActive
      ? '0 1px 6px rgba(0, 0, 0, 0.95), 0 0 2px rgba(0, 0, 0, 0.9)'
      : '0 1px 4px rgba(0, 0, 0, 0.55)',
  };
}

/**
 * Sanitizes speech transcripts and discards bracketed noise/silence artifacts.
 */
export function sanitizeTranscriptSegment(raw: string): string {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/\[(?:silence|music|noise|inaudible|applause|laughter|blank_audio)\]/gi, '')
    .replace(/\((?:silence|music|noise|inaudible|no speech)\)/gi, '')
    .trim();

  if (!cleaned || /^(?:silence|no speech|none|n\/a|\.+)$/i.test(cleaned)) {
    return '';
  }

  return cleaned.length > 260 ? cleaned.slice(0, 260).trimEnd() + '…' : cleaned;
}

export function computeTimeDomainRms(samples: Float32Array | ArrayLike<number>): number {
  if (!samples || samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Adaptive ambient noise floor tracker matching JOI Subtitles 3.0.
 */
export function updateNoiseFloor(currentFloor: number, rms: number): number {
  const clamped = Math.max(0.0001, Math.min(0.05, rms));
  return clamped < currentFloor
    ? currentFloor * 0.9 + clamped * 0.1
    : currentFloor * 0.985 + clamped * 0.015;
}

export function mergeFloat32Chunks(
  chunks: readonly Float32Array[],
  totalSamples: number
): Float32Array {
  const out = new Float32Array(Math.max(0, totalSamples));
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/**
 * First-order 80Hz high-pass filter to remove mic DC offset and room rumble.
 */
export function highPassFilter80Hz(samples: Float32Array, sampleRate = 16000): Float32Array {
  if (samples.length < 16) return samples;
  const alpha = Math.exp((-2 * Math.PI * 80) / Math.max(8000, sampleRate));
  const out = new Float32Array(samples.length);
  let prevX = samples[0];
  let prevY = 0;
  out[0] = 0;
  for (let i = 1; i < samples.length; i++) {
    const x = samples[i];
    const y = alpha * (prevY + x - prevX);
    out[i] = y;
    prevX = x;
    prevY = y;
  }
  return out;
}

/**
 * Downsamples or resamples mono Float32 PCM audio cleanly to targetRate (16 kHz).
 */
export function resampleAudio(
  samples: Float32Array,
  inputRate: number,
  targetRate = 16000
): Float32Array {
  if (inputRate === targetRate || samples.length === 0) return samples;
  const ratio = inputRate / targetRate;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);

  if (ratio > 1.05) {
    const halfWindow = Math.max(1, ratio * 0.75);
    for (let i = 0; i < outLength; i++) {
      const center = i * ratio;
      const start = Math.max(0, Math.floor(center - halfWindow));
      const end = Math.min(samples.length - 1, Math.ceil(center + halfWindow));
      let acc = 0;
      let weightSum = 0;
      for (let j = start; j <= end; j++) {
        const w = Math.max(0, 1 - Math.abs(j - center) / (halfWindow + 0.5));
        acc += samples[j] * w;
        weightSum += w;
      }
      out[i] = weightSum > 0 ? acc / weightSum : samples[Math.min(samples.length - 1, Math.round(center))];
    }
    return out;
  }

  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const nextIdx = Math.min(samples.length - 1, idx + 1);
    const frac = pos - idx;
    out[i] = samples[idx] * (1 - frac) + samples[nextIdx] * frac;
  }
  return out;
}

/**
 * Encodes Float32 microphone samples into a normalized 16kHz mono 16-bit PCM WAV binary
 * matching JOI Subtitles 3.0's exact WAV encoder.
 */
export function encodePcm16Wav(
  samples: Float32Array,
  inputRate = 16000,
  targetRate = 16000
): Uint8Array {
  const safeIn = inputRate > 0 ? inputRate : 16000;
  const safeOut = targetRate > 0 ? targetRate : 16000;
  const filtered = samples.length >= 64 ? highPassFilter80Hz(samples, safeIn) : samples;
  const resampled = resampleAudio(filtered, safeIn, safeOut);
  const len = resampled.length;

  let gain = 1;
  if (len >= 64) {
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < len; i++) {
      const s = resampled[i];
      sumSq += s * s;
      const abs = s < 0 ? -s : s;
      if (abs > peak) peak = abs;
    }
    const rms = Math.sqrt(sumSq / len);
    if (rms > 0.001) {
      gain = Math.max(1, Math.min(8, 0.17 / rms));
    } else if (peak > 0.002 && peak < 0.45) {
      gain = Math.min(6, 0.72 / peak);
    }
  } else {
    let peak = 0;
    for (let i = 0; i < len; i++) {
      const abs = Math.abs(resampled[i]);
      if (abs > peak) peak = abs;
    }
    gain = peak > 0.002 && peak < 0.45 ? Math.min(6, 0.75 / peak) : 1;
  }

  const totalBytes = 44 + len * 2;
  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + len * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, safeOut, true);
  view.setUint32(28, safeOut * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, len * 2, true);

  let byteOffset = 44;
  for (let i = 0; i < len; i++) {
    let v = resampled[i] * gain;
    const abs = v < 0 ? -v : v;
    if (abs > 0.85) {
      v = (v < 0 ? -1 : 1) * (0.85 + 0.145 * Math.tanh((abs - 0.85) / 0.25));
    }
    const clamped = Math.max(-1, Math.min(1, v));
    const pcm16 = clamped < 0 ? clamped * 32768 : clamped * 32767;
    view.setInt16(byteOffset, pcm16, true);
    byteOffset += 2;
  }

  return new Uint8Array(buffer);
}

/**
 * Memory-bounded LRU cache (default 250 short phrases) to eliminate duplicate
 * translation network requests while capping JS heap usage.
 */
export class TranslationLruCache {
  private map = new Map<string, string>();
  private maxEntries: number;

  constructor(maxEntries = 250) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  public get(key: string): string | undefined {
    const val = this.map.get(key);
    if (val === undefined) return undefined;
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }

  public set(key: string, value: string): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, value);
  }

  public clear(): void {
    this.map.clear();
  }

  public get size(): number {
    return this.map.size;
  }
}
