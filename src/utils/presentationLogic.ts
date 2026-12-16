export type PresentationSectionTheme = 'green' | 'orange' | 'red' | 'ivory' | 'magenta';

export interface PresentationPalette {
  theme: PresentationSectionTheme;
  backgroundHex: string;
  textHex: string;
  mutedTextHex: string;
  borderHex: string;
  controlBgHex: string;
  controlTextHex: string;
}

export const TOTAL_PRESENTATION_SLIDES = 18;
export const INTRO_PRESENTATION_SLIDE_INDEX = 0;
export const RED_TWO_SLIDE_INDEX = 10; // 1-based slide 11 (second red slide)
export const HONORABLE_MENTIONS_SLIDE_INDEX = 13; // 1-based slide 14
export const RELATE_SLIDE_INDEX = 14; // 1-based slide 15
export const PURPLE_ONE_SLIDE_INDEX = 15; // 1-based slide 16 (anchor for 5 downward panels)
export const PURPLE_TWO_SLIDE_INDEX = 16; // 1-based slide 17
export const DOWNWARD_RED_SLIDES_COUNT = 1;
export const DOWNWARD_IVORY_SLIDES_COUNT = 1;
export const DOWNWARD_PURPLE_SLIDES_COUNT = 5;
export const VIDEO_SLIDE_INDICES = [4, 8, 12, 17] as const; // 1-based slides: 5, 9, 13, 18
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
  ivory: {
    theme: 'ivory',
    backgroundHex: '#F3EEE1',
    textHex: '#171512',
    mutedTextHex: '#4B443B',
    borderHex: 'rgba(23, 21, 18, 0.24)',
    controlBgHex: 'rgba(23, 21, 18, 0.88)',
    controlTextHex: '#F3EEE1',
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

export const DOWNWARD_PURPLE_PALETTES: readonly PresentationPalette[] = [
  {
    // Downward 1: neonK — deep cyberpunk rain-slick navy-slate
    theme: 'magenta',
    backgroundHex: '#15202B',
    textHex: '#E6F1FA',
    mutedTextHex: '#B6D0E6',
    borderHex: 'rgba(230, 241, 250, 0.28)',
    controlBgHex: 'rgba(13, 21, 30, 0.84)',
    controlTextHex: '#E6F1FA',
  },
  {
    // Downward 2: techJOI — warm tungsten CRT amber shadow
    theme: 'magenta',
    backgroundHex: '#33270F',
    textHex: '#F9EED7',
    mutedTextHex: '#E2CEAA',
    borderHex: 'rgba(249, 238, 215, 0.28)',
    controlBgHex: 'rgba(30, 22, 8, 0.84)',
    controlTextHex: '#F9EED7',
  },
  {
    // Downward 3: junkyard — overcast concrete & rusted iron slate
    theme: 'magenta',
    backgroundHex: '#4E4A43',
    textHex: '#F5F2EB',
    mutedTextHex: '#DDD7CC',
    borderHex: 'rgba(245, 242, 235, 0.28)',
    controlBgHex: 'rgba(42, 39, 35, 0.84)',
    controlTextHex: '#F5F2EB',
  },
  {
    // Downward 4: desert — Las Vegas radiation burnt amber haze
    theme: 'magenta',
    backgroundHex: '#6E3A16',
    textHex: '#FFF2E4',
    mutedTextHex: '#F0D3B8',
    borderHex: 'rgba(255, 242, 228, 0.30)',
    controlBgHex: 'rgba(62, 31, 10, 0.84)',
    controlTextHex: '#FFF2E4',
  },
  {
    // Downward 5: tree — cold overcast farm olive-slate
    theme: 'magenta',
    backgroundHex: '#4F5549',
    textHex: '#F3F6EE',
    mutedTextHex: '#D5DCCE',
    borderHex: 'rgba(243, 246, 238, 0.28)',
    controlBgHex: 'rgba(42, 46, 39, 0.84)',
    controlTextHex: '#F3F6EE',
  },
] as const;

export function clampPresentationSlideIndex(index: number): number {
  return Math.max(0, Math.min(FINAL_PRESENTATION_SLIDE_INDEX, Math.round(index)));
}

export function getMaxVerticalDepthForSlide(colIndex: number): number {
  const safeCol = clampPresentationSlideIndex(colIndex);
  if (safeCol === RED_TWO_SLIDE_INDEX) return DOWNWARD_RED_SLIDES_COUNT;
  if (safeCol === RELATE_SLIDE_INDEX) return DOWNWARD_IVORY_SLIDES_COUNT;
  if (safeCol === PURPLE_ONE_SLIDE_INDEX) return DOWNWARD_PURPLE_SLIDES_COUNT;
  return 0;
}

export function clampVerticalDepth(colIndex: number, depth: number): number {
  const maxDepth = getMaxVerticalDepthForSlide(colIndex);
  if (maxDepth === 0) {
    return 0;
  }
  return Math.max(0, Math.min(maxDepth, Math.round(depth)));
}

export function movePresentationCoord(
  colIndex: number,
  verticalDepth: number,
  dRow: number,
  dCol: number
): { activeIndex: number; verticalDepth: number } {
  const safeCol = clampPresentationSlideIndex(colIndex);
  const safeRow = clampVerticalDepth(safeCol, verticalDepth);

  if (dRow !== 0 && getMaxVerticalDepthForSlide(safeCol) > 0) {
    return {
      activeIndex: safeCol,
      verticalDepth: clampVerticalDepth(safeCol, safeRow + dRow),
    };
  }

  if (dCol !== 0 && safeRow === 0) {
    const nextCol = clampPresentationSlideIndex(safeCol + dCol);
    return {
      activeIndex: nextCol,
      verticalDepth: 0,
    };
  }

  return { activeIndex: safeCol, verticalDepth: safeRow };
}

export function isIntroSlideIndex(index: number): boolean {
  return clampPresentationSlideIndex(index) === INTRO_PRESENTATION_SLIDE_INDEX;
}

export function isVideoSlideIndex(index: number): boolean {
  return (VIDEO_SLIDE_INDICES as readonly number[]).includes(index);
}

export function getThemeForSlideIndex(index: number): PresentationSectionTheme {
  const clamped = clampPresentationSlideIndex(index);
  if (clamped <= 4) return 'green';
  if (clamped <= 8) return 'orange';
  if (clamped <= 12) return 'red';
  if (clamped <= 14) return 'ivory';
  return 'magenta';
}

export function getPaletteForSlideIndex(index: number): PresentationPalette {
  const clamped = clampPresentationSlideIndex(index);
  if (
    clamped === INTRO_PRESENTATION_SLIDE_INDEX ||
    clamped === FINAL_PRESENTATION_SLIDE_INDEX
  ) {
    return FINAL_ABYSS_PALETTE;
  }
  return PRESENTATION_PALETTES[getThemeForSlideIndex(clamped)];
}

/**
 * Returns the full-screen backdrop palette for a 2D presentation coordinate:
 * pure #000000 black for intro and video slides, image-matched seamless palettes
 * for the 5 downward panels under Purple Slide 1, and section palettes otherwise.
 */
export function getBackdropPaletteForSlideIndex(
  index: number,
  verticalDepth = 0
): PresentationPalette {
  const clamped = clampPresentationSlideIndex(index);
  const safeRow = clampVerticalDepth(clamped, verticalDepth);
  if (clamped === PURPLE_ONE_SLIDE_INDEX && safeRow > 0) {
    return DOWNWARD_PURPLE_PALETTES[safeRow - 1] ?? PRESENTATION_PALETTES.magenta;
  }
  if (isIntroSlideIndex(clamped) || isVideoSlideIndex(clamped)) {
    return FINAL_ABYSS_PALETTE;
  }
  return PRESENTATION_PALETTES[getThemeForSlideIndex(clamped)];
}

function parseColorChannels(color: string): [number, number, number, number] {
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const clean = trimmed.slice(1);
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean;
    const r = parseInt(full.slice(0, 2), 16) || 0;
    const g = parseInt(full.slice(2, 4), 16) || 0;
    const b = parseInt(full.slice(4, 6), 16) || 0;
    return [r, g, b, 1];
  }
  const rgbaMatch =
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(
      trimmed
    );
  if (rgbaMatch) {
    return [
      Number(rgbaMatch[1]) || 0,
      Number(rgbaMatch[2]) || 0,
      Number(rgbaMatch[3]) || 0,
      rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1,
    ];
  }
  return [0, 0, 0, 1];
}

export function interpolateHexColor(hexA: string, hexB: string, t: number): string {
  const clampedT = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseColorChannels(hexA);
  const [r2, g2, b2] = parseColorChannels(hexB);
  const r = Math.round(r1 + (r2 - r1) * clampedT);
  const g = Math.round(g1 + (g2 - g1) * clampedT);
  const b = Math.round(b1 + (b2 - b1) * clampedT);
  return `#${[r, g, b]
    .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

export function interpolateCssColor(colorA: string, colorB: string, t: number): string {
  const clampedT = Math.max(0, Math.min(1, t));
  const [r1, g1, b1, a1] = parseColorChannels(colorA);
  const [r2, g2, b2, a2] = parseColorChannels(colorB);
  const r = Math.round(r1 + (r2 - r1) * clampedT);
  const g = Math.round(g1 + (g2 - g1) * clampedT);
  const b = Math.round(b1 + (b2 - b1) * clampedT);
  const a = Number((a1 + (a2 - a1) * clampedT).toFixed(3));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function interpolatePalettes(
  basePalette: PresentationPalette,
  targetPalette: PresentationPalette,
  progress: number
): PresentationPalette {
  const clamped = Math.max(0, Math.min(1, progress));
  return {
    theme: clamped >= 0.5 ? targetPalette.theme : basePalette.theme,
    backgroundHex: interpolateHexColor(
      basePalette.backgroundHex,
      targetPalette.backgroundHex,
      clamped
    ),
    textHex: interpolateHexColor(basePalette.textHex, targetPalette.textHex, clamped),
    mutedTextHex: interpolateHexColor(
      basePalette.mutedTextHex,
      targetPalette.mutedTextHex,
      clamped
    ),
    borderHex: interpolateCssColor(basePalette.borderHex, targetPalette.borderHex, clamped),
    controlBgHex: interpolateCssColor(
      basePalette.controlBgHex,
      targetPalette.controlBgHex,
      clamped
    ),
    controlTextHex: interpolateHexColor(
      basePalette.controlTextHex,
      targetPalette.controlTextHex,
      clamped
    ),
  };
}

/**
 * Dynamically interpolates the active backdrop palette during horizontal or vertical
 * drag gestures so background, ink, and border colors morph seamlessly as the user pulls
 * toward any adjacent slide (including between Purple Slide 1 and its 5 downward panels).
 */
export function getInterpolatedPaletteForDrag(
  activeIndex: number,
  dragOffsetPx: number,
  viewportWidth: number,
  verticalDepth = 0,
  dragOffsetYPx = 0,
  viewportHeight = 900
): PresentationPalette {
  const safeCol = clampPresentationSlideIndex(activeIndex);
  const safeRow = clampVerticalDepth(safeCol, verticalDepth);
  const basePalette = getBackdropPaletteForSlideIndex(safeCol, safeRow);

  if (
    getMaxVerticalDepthForSlide(safeCol) > 0 &&
    Math.abs(dragOffsetYPx) >= Math.abs(dragOffsetPx) &&
    Math.abs(dragOffsetYPx) >= 1 &&
    viewportHeight > 0
  ) {
    const neighborRow = clampVerticalDepth(
      safeCol,
      safeRow + (dragOffsetYPx < 0 ? 1 : -1)
    );
    if (neighborRow === safeRow) {
      return basePalette;
    }
    const targetPalette = getBackdropPaletteForSlideIndex(safeCol, neighborRow);
    const progress = Math.max(0, Math.min(1, Math.abs(dragOffsetYPx) / (viewportHeight * 0.55)));
    return interpolatePalettes(basePalette, targetPalette, progress);
  }

  if (safeRow !== 0 || Math.abs(dragOffsetPx) < 1 || viewportWidth <= 0) {
    return basePalette;
  }

  const neighborIndex = clampPresentationSlideIndex(
    safeCol + (dragOffsetPx < 0 ? 1 : -1)
  );
  if (neighborIndex === safeCol) {
    return basePalette;
  }

  const targetPalette = getBackdropPaletteForSlideIndex(neighborIndex, 0);
  const progress = Math.max(0, Math.min(1, Math.abs(dragOffsetPx) / (viewportWidth * 0.55)));
  return interpolatePalettes(basePalette, targetPalette, progress);
}

/**
 * Returns the adjacent slide/panel backdrop hex and normalized [0, 1] blend
 * progress for pointer drags so the UI can crossfade full-screen colors on
 * the GPU via compositor-only `opacity` without per-frame CPU repaints.
 */
export function getDragBackdropTarget(
  activeIndex: number,
  dragOffsetPx: number,
  viewportWidth: number,
  verticalDepth = 0,
  dragOffsetYPx = 0,
  viewportHeight = 900
): { baseHex: string; targetHex: string; progress: number } {
  const safeCol = clampPresentationSlideIndex(activeIndex);
  const safeRow = clampVerticalDepth(safeCol, verticalDepth);
  const baseHex = getBackdropPaletteForSlideIndex(safeCol, safeRow).backgroundHex;

  if (
    getMaxVerticalDepthForSlide(safeCol) > 0 &&
    Math.abs(dragOffsetYPx) >= Math.abs(dragOffsetPx) &&
    Math.abs(dragOffsetYPx) >= 1 &&
    viewportHeight > 0
  ) {
    const neighborRow = clampVerticalDepth(
      safeCol,
      safeRow + (dragOffsetYPx < 0 ? 1 : -1)
    );
    if (neighborRow === safeRow) {
      return { baseHex, targetHex: baseHex, progress: 0 };
    }
    const targetHex = getBackdropPaletteForSlideIndex(safeCol, neighborRow).backgroundHex;
    const progress = Math.max(0, Math.min(1, Math.abs(dragOffsetYPx) / (viewportHeight * 0.55)));
    return { baseHex, targetHex, progress };
  }

  if (safeRow !== 0 || Math.abs(dragOffsetPx) < 1 || viewportWidth <= 0) {
    return { baseHex, targetHex: baseHex, progress: 0 };
  }

  const neighborIndex = clampPresentationSlideIndex(
    safeCol + (dragOffsetPx < 0 ? 1 : -1)
  );
  if (neighborIndex === safeCol) {
    return { baseHex, targetHex: baseHex, progress: 0 };
  }

  const targetHex = getBackdropPaletteForSlideIndex(neighborIndex, 0).backgroundHex;
  const progress = Math.max(0, Math.min(1, Math.abs(dragOffsetPx) / (viewportWidth * 0.55)));
  return { baseHex, targetHex, progress };
}

/**
 * Only colored text slides (indices 1, 2, 4, 5, 7, 8, 10, 11) play section
 * background music; the pure black opening slide and video slides silence it.
 */
export function shouldPlayPresentationMusic(index: number): boolean {
  return !isIntroSlideIndex(index) && !isVideoSlideIndex(index);
}

/**
 * On-screen navigation arrows are omitted from every slide so navigation stays
 * purely gesture, wheel, and keyboard driven.
 */
export function shouldShowPresentationArrows(_index: number): boolean {
  return false;
}

export function isVideoPauseToggleKey(key: string, hasModifier = false): boolean {
  if (hasModifier) return false;
  return key.toLowerCase() === 'k';
}

export function nextVideoPauseStateForKey(
  key: string,
  slideIndex: number,
  currentlyPaused: boolean,
  hasModifier = false
): boolean {
  if (!isVideoSlideIndex(slideIndex)) return false;
  if (!isVideoPauseToggleKey(key, hasModifier)) return currentlyPaused;
  return !currentlyPaused;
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
export const MAX_NORMALIZED_TRACK_GAIN = 2.0;
export const MAX_EFFECTIVE_AUDIO_GAIN = 4.0;
export const MUSIC_FADE_IN_DURATION_MS = 2500;

/**
 * Converts a track's integrated EBU R128 loudness (LUFS) into a normalized
 * linear playback gain [0.02, 2.0] so all section MP3s (including quieter tracks
 * below -17.1 LUFS) share an identical loudness aligned with the presentation videos.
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
  return Math.max(
    0.02,
    Math.min(MAX_NORMALIZED_TRACK_GAIN, Number(scaled.toFixed(4)))
  );
}

/**
 * Smooth perceptual fade-in envelope [0, 1] used at the start of every
 * presentation background music track.
 */
export function computeFadeInMultiplier(
  elapsedMs: number,
  durationMs = MUSIC_FADE_IN_DURATION_MS
): number {
  if (durationMs <= 0) return 1;
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  if (elapsedMs >= durationMs) return 1;
  const linear = elapsedMs / durationMs;
  return Number(Math.pow(linear, 1.8).toFixed(4));
}

export const VOLUME_SLIDER_IDLE_HIDE_MS = 3000;
export const DEFAULT_PRESENTATION_VOLUME = 1;
export const MAX_PRESENTATION_VOLUME = 2;

export function clampPresentationVolume(volume: number): number {
  if (!Number.isFinite(volume)) return DEFAULT_PRESENTATION_VOLUME;
  return Math.max(0, Math.min(MAX_PRESENTATION_VOLUME, Number(volume.toFixed(4))));
}

export function computeEffectiveAudioVolume(
  trackNormalizedVolume: number,
  globalVolume: number
): number {
  const safeTrack = Math.max(
    0,
    Math.min(
      MAX_NORMALIZED_TRACK_GAIN,
      Number.isFinite(trackNormalizedVolume) ? trackNormalizedVolume : 1
    )
  );
  const raw = safeTrack * clampPresentationVolume(globalVolume);
  return Math.max(0, Math.min(MAX_EFFECTIVE_AUDIO_GAIN, Number(raw.toFixed(4))));
}

export function getAudioMimeTypeForPath(src: string): string {
  const clean = src.split('?')[0].toLowerCase();
  if (clean.endsWith('.ogg') || clean.endsWith('.oga')) return 'audio/ogg';
  if (clean.endsWith('.wav')) return 'audio/wav';
  if (clean.endsWith('.m4a') || clean.endsWith('.aac')) return 'audio/mp4';
  return 'audio/mpeg';
}
