export type PresentationSectionTheme = 'green' | 'orange' | 'red' | 'magenta';

export interface PresentationPalette {
  theme: PresentationSectionTheme;
  backgroundHex: string;
  textHex: string;
  mutedTextHex: string;
  borderHex: string;
  controlBgHex: string;
  controlTextHex: string;
}

export const TOTAL_PRESENTATION_SLIDES = 12;
export const VIDEO_SLIDE_INDICES = [2, 5, 8, 11] as const; // 1-based slides: 3, 6, 9, 12
export const FINAL_PRESENTATION_SLIDE_INDEX = TOTAL_PRESENTATION_SLIDES - 1;
export const END_RETURN_DELAY_MS = 5000;

export const PRESENTATION_PALETTES: Record<PresentationSectionTheme, PresentationPalette> = {
  green: {
    theme: 'green',
    backgroundHex: '#24352B',
    textHex: '#F3F1E8',
    mutedTextHex: '#CBD6C8',
    borderHex: 'rgba(243, 241, 232, 0.28)',
    controlBgHex: 'rgba(18, 28, 22, 0.78)',
    controlTextHex: '#F3F1E8',
  },
  orange: {
    theme: 'orange',
    backgroundHex: '#FFB87A',
    textHex: '#140802',
    mutedTextHex: '#331706',
    borderHex: 'rgba(20, 8, 2, 0.34)',
    controlBgHex: 'rgba(20, 8, 2, 0.88)',
    controlTextHex: '#FFB87A',
  },
  red: {
    theme: 'red',
    backgroundHex: '#5A2226',
    textHex: '#F8F2EC',
    mutedTextHex: '#DFC5C3',
    borderHex: 'rgba(248, 242, 236, 0.28)',
    controlBgHex: 'rgba(40, 14, 16, 0.78)',
    controlTextHex: '#F8F2EC',
  },
  magenta: {
    theme: 'magenta',
    backgroundHex: '#46225E',
    textHex: '#F3EAFF',
    mutedTextHex: '#D9C2F2',
    borderHex: 'rgba(232, 204, 255, 0.30)',
    controlBgHex: 'rgba(26, 12, 38, 0.80)',
    controlTextHex: '#E8CCFF',
  },
};

export const FINAL_ABYSS_PALETTE: PresentationPalette = {
  theme: 'magenta',
  backgroundHex: '#000000',
  textHex: '#EAE6DF',
  mutedTextHex: '#B8B3AA',
  borderHex: 'rgba(234, 230, 223, 0.35)',
  controlBgHex: 'rgba(0, 0, 0, 0.86)',
  controlTextHex: '#EAE6DF',
};

export function clampPresentationSlideIndex(index: number): number {
  return Math.max(0, Math.min(FINAL_PRESENTATION_SLIDE_INDEX, Math.round(index)));
}

export function isVideoSlideIndex(index: number): boolean {
  return (VIDEO_SLIDE_INDICES as readonly number[]).includes(index);
}

export function getThemeForSlideIndex(index: number): PresentationSectionTheme {
  const clamped = clampPresentationSlideIndex(index);
  if (clamped <= 2) return 'green';
  if (clamped <= 5) return 'orange';
  if (clamped <= 8) return 'red';
  return 'magenta';
}

export function getPaletteForSlideIndex(index: number): PresentationPalette {
  const clamped = clampPresentationSlideIndex(index);
  if (clamped === FINAL_PRESENTATION_SLIDE_INDEX) {
    return FINAL_ABYSS_PALETTE;
  }
  return PRESENTATION_PALETTES[getThemeForSlideIndex(clamped)];
}

/**
 * Only text slides (1, 2, 4, 5, 7, 8, 10, 11) play section background music;
 * video slides (3, 6, 9, 12) automatically silence background music.
 */
export function shouldPlayPresentationMusic(index: number): boolean {
  return !isVideoSlideIndex(index);
}

/**
 * Arrow buttons are shown only on text slides and omitted from full-screen
 * video panels (3, 6, 9, 12) so videos play cleanly without overlaid arrows.
 */
export function shouldShowPresentationArrows(index: number): boolean {
  return !isVideoSlideIndex(index);
}

/**
 * Virtualization window for 4GB RAM optimization: keeps only the active slide
 * and its immediate neighbors mounted in the DOM so distant slides & heavy video
 * decoders never accumulate in memory.
 */
export function shouldMountSlideInWindow(
  slideIndex: number,
  activeIndex: number,
  radius = 1
): boolean {
  return Math.abs(slideIndex - activeIndex) <= radius;
}

/**
 * Computes clamped 0-100 progress percentage for the in-memory presentation loader,
 * falling back smoothly to item-count progress if Content-Length headers are absent.
 */
export function computeLoadProgressPercent(
  loadedBytes: number,
  totalBytes: number,
  completedAssets: number,
  totalAssets: number
): number {
  if (totalAssets <= 0) return 100;
  if (completedAssets >= totalAssets) return 100;
  if (totalBytes > 0) {
    return Math.max(0, Math.min(99, Math.floor((loadedBytes / totalBytes) * 100)));
  }
  return Math.max(0, Math.min(99, Math.floor((completedAssets / totalAssets) * 100)));
}

export const DEFAULT_RANGE_CHUNK_BYTES = 6 * 1024 * 1024; // 6 MiB stays well under 32 MiB reverse-proxy caps

export interface ParsedContentRange {
  start: number;
  end: number;
  total: number;
}

/**
 * Parses an HTTP Content-Range header (e.g. "bytes 0-6291455/37077771").
 */
export function parseContentRangeHeader(header: string | null): ParsedContentRange | null {
  if (!header) return null;
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(header.trim());
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2]);
  const total = Number(match[3]);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(total) ||
    end < start ||
    total <= 0
  ) {
    return null;
  }
  return { start, end, total };
}

/**
 * Splits a known byte length into sequential inclusive [start, end] slices
 * so individual HTTP requests never hit reverse-proxy response limits.
 */
export function buildByteRangePlan(
  totalBytes: number,
  chunkBytes = DEFAULT_RANGE_CHUNK_BYTES
): Array<{ start: number; end: number }> {
  if (totalBytes <= 0 || chunkBytes <= 0) return [];
  const ranges: Array<{ start: number; end: number }> = [];
  for (let start = 0; start < totalBytes; start += chunkBytes) {
    const end = Math.min(totalBytes - 1, start + chunkBytes - 1);
    ranges.push({ start, end });
  }
  return ranges;
}

/**
 * Relative luminance / WCAG contrast ratio helper to validate legible text colors
 * against every neon section palette.
 */
export function computeHexContrastRatio(hexA: string, hexB: string): number {
  const parse = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  };
  const lum = (rgb: [number, number, number]): number => {
    const linear = rgb.map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const l1 = lum(parse(hexA));
  const l2 = lum(parse(hexB));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export const TARGET_PRESENTATION_TRACK_LUFS = -17.1;
export const BASE_PRESENTATION_MUSIC_VOLUME = 1.0;

/**
 * Converts a track's integrated EBU R128 loudness (LUFS) into a normalized
 * linear playback volume [0.02, 1.0] so all section MP3s share an identical
 * loudness aligned with the presentation videos (~ -17 LUFS).
 */
export function computeNormalizedMusicVolume(
  measuredLufs: number | undefined,
  targetLufs = TARGET_PRESENTATION_TRACK_LUFS,
  baseVolume = BASE_PRESENTATION_MUSIC_VOLUME
): number {
  if (measuredLufs === undefined || !Number.isFinite(measuredLufs)) {
    return baseVolume;
  }
  const deltaDb = targetLufs - measuredLufs;
  const scaled = baseVolume * Math.pow(10, deltaDb / 20);
  return Math.max(0.02, Math.min(1.0, Number(scaled.toFixed(4))));
}
