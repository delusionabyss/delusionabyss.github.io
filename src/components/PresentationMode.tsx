import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  DownwardPurpleSlide,
  DownwardStatementSlide,
  HONORABLE_MENTION_IMAGES,
  HonorableMentionItem,
  PRESENTATION_MUSIC_BY_THEME,
  PRESENTATION_REFERENCES,
  PRESENTATION_SLIDE_IMAGES,
  PRESENTATION_SLIDES,
  PRESENTATION_VIDEO_URLS,
  PURPLE_DOWNWARD_SLIDES,
  PresentationSlide,
  PresentationVideoSlide,
} from '../data/presentationContent';
import {
  DEFAULT_PRESENTATION_VOLUME,
  END_RETURN_DELAY_MS,
  FINAL_PRESENTATION_SLIDE_INDEX,
  HONORABLE_MENTIONS_SLIDE_INDEX,
  PURPLE_ONE_SLIDE_INDEX,
  PURPLE_TWO_SLIDE_INDEX,
  PresentationPalette,
  TOTAL_PRESENTATION_SLIDES,
  VOLUME_SLIDER_IDLE_HIDE_MS,
  clampPresentationVolume,
  getAudioMimeTypeForPath,
  getBackdropPaletteForSlideIndex,
  getDragBackdropTarget,
  getMaxVerticalDepthForSlide,
  getPaletteForSlideIndex,
  getThemeForSlideIndex,
  isIntroSlideIndex,
  isVideoSlideIndex,
  movePresentationCoord,
  nextVideoPauseStateForKey,
  shouldMountSlideInWindow,
  shouldPlayPresentationMusic,
} from '../utils/presentationLogic';
import { resolveSwipeDelta } from '../utils/gridLogic';
import {
  PresentationAssetDescriptor,
  preloadPresentationAssets,
} from '../utils/presentationAssetLoader';
import { presentationMusic } from '../utils/presentationAudio';
import { soundEngine } from '../utils/soundEngine';
import { buildCachedPresentationImages } from '../utils/presentationImageCache';
import {
  clearSlideAtmosphereCache,
  warmSlideAtmosphereCache,
} from '../utils/slideAtmosphereCache';
import { MatrixRainCanvas } from './MatrixRainCanvas';
import { SlideAtmosphereCanvas } from './SlideAtmosphereCanvas';

interface PresentationModeProps {
  onReturnToAbyss: () => void;
}

interface VideoSlideFrameProps {
  slide: PresentationVideoSlide;
  resolvedVideoSrc: string;
  resolvedSubtitleSrc?: string;
  isActive: boolean;
  isPaused: boolean;
  globalVolume: number;
  palette: PresentationPalette;
  onVideoReady?: (slideNumber: number) => void;
  onFinalVideoEnded?: () => void;
}

type PresentationPhase = 'loading' | 'presenting';

interface AssetLoadState {
  progressPercent: number;
  completedCount: number;
  totalCount: number;
  loadedBytes: number;
  totalBytes: number;
  isReady: boolean;
  error: string | null;
}

const VideoSlideFrame: React.FC<VideoSlideFrameProps> = React.memo(({
  slide,
  resolvedVideoSrc,
  resolvedSubtitleSrc,
  isActive,
  isPaused,
  globalVolume,
  palette,
  onVideoReady,
  onFinalVideoEnded,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoGainRef = useRef<GainNode | null>(null);
  const videoSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const globalVolumeRef = useRef<number>(globalVolume);
  globalVolumeRef.current = globalVolume;
  const isPausedRef = useRef<boolean>(isPaused);
  isPausedRef.current = isPaused;
  const onVideoReadyRef = useRef(onVideoReady);
  onVideoReadyRef.current = onVideoReady;
  const [videoReady, setVideoReady] = useState<boolean>(false);

  const markVideoReady = useCallback(() => {
    setVideoReady(true);
    onVideoReadyRef.current?.(slide.slideNumber);
  }, [slide.slideNumber]);

  useEffect(() => {
    const video = videoRef.current;
    if (video && video.readyState >= 2) {
      markVideoReady();
    }
  }, [resolvedVideoSrc, markVideoReady]);

  const ensureVideoGainPipeline = useCallback((video: HTMLVideoElement) => {
    const sharedCtx = presentationMusic.getOrCreateSharedContext();
    if (!sharedCtx) return;
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    if (videoGainRef.current) return;
    try {
      const source = sharedCtx.createMediaElementSource(video);
      const gain = sharedCtx.createGain();
      gain.gain.value = 1;
      source.connect(gain);
      gain.connect(sharedCtx.destination);
      videoSourceRef.current = source;
      videoGainRef.current = gain;
    } catch {
      // Fallback cleanly to native [0, 1] volume if AudioContext unavailable
    }
  }, []);

  const applyVideoVolumeLevel = useCallback(
    (video: HTMLVideoElement, rawVol: number) => {
      const clamped = clampPresentationVolume(rawVol);
      const nativeVol = Math.min(1, clamped);
      const boostGain = clamped > 1.001 ? clamped : 1;

      if (boostGain > 1.001) {
        ensureVideoGainPipeline(video);
      }

      if (videoGainRef.current) {
        const sharedCtx = presentationMusic.getOrCreateSharedContext();
        video.volume = 1;
        video.muted = clamped <= 0.001;
        if (sharedCtx) {
          if (sharedCtx.state === 'suspended') {
            sharedCtx.resume().catch(() => {});
          }
          videoGainRef.current.gain.setTargetAtTime(
            boostGain,
            sharedCtx.currentTime,
            0.02
          );
        }
        return;
      }

      video.volume = nativeVol;
      video.muted = clamped <= 0.001;
    },
    [ensureVideoGainPipeline]
  );

  // Force native browser cue track visibility once loaded
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !resolvedSubtitleSrc) return;

    const enableSubtitles = () => {
      for (let i = 0; i < video.textTracks.length; i++) {
        video.textTracks[i].mode = 'showing';
      }
    };

    enableSubtitles();
    video.textTracks.addEventListener?.('addtrack', enableSubtitles);
    return () => {
      video.textTracks.removeEventListener?.('addtrack', enableSubtitles);
    };
  }, [resolvedSubtitleSrc]);

  // Restart playback cleanly from 00:00 whenever entering the video slide,
  // and immediately pause + rewind to 0 when leaving.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isActive) {
      let cancelled = false;

      const startFromZero = async () => {
        try {
          video.currentTime = 0;
        } catch {
          // Ignore seek error before metadata arrives
        }
        applyVideoVolumeLevel(video, globalVolumeRef.current);
        if (isPausedRef.current) {
          video.pause();
          return;
        }
        try {
          await video.play();
        } catch {
          // Fallback if strict autoplay policy blocks unmuted playback
          if (cancelled) return;
          try {
            video.muted = true;
            await video.play();
          } catch {
            // Ignore secondary error if unmounted mid-play
          }
        }
      };

      void startFromZero();

      return () => {
        cancelled = true;
      };
    }

    video.pause();
    try {
      video.currentTime = 0;
    } catch {
      // Ignore if metadata unloaded
    }
  }, [isActive, applyVideoVolumeLevel]);

  // Pause or resume in-place when user toggles pause with the 'k' key
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isActive) return;

    if (isPaused) {
      video.pause();
      return;
    }

    applyVideoVolumeLevel(video, globalVolumeRef.current);
    video.play().catch(() => {
      try {
        video.muted = true;
        void video.play();
      } catch {
        // Ignore secondary error if unmounted
      }
    });
  }, [isActive, isPaused, applyVideoVolumeLevel]);

  // Apply live global volume adjustments immediately to mounted videos
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    applyVideoVolumeLevel(video, globalVolume);
  }, [globalVolume, applyVideoVolumeLevel]);

  // Release video decoder & Web Audio gain nodes on virtualization unmount
  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (videoSourceRef.current) {
        try {
          videoSourceRef.current.disconnect();
        } catch {
          // Ignore
        }
        videoSourceRef.current = null;
      }
      if (videoGainRef.current) {
        try {
          videoGainRef.current.disconnect();
        } catch {
          // Ignore
        }
        videoGainRef.current = null;
      }
      if (!video) return;
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // Ignore cleanup exceptions
      }
    };
  }, []);

  return (
    <div
      style={{ opacity: isActive ? 1 : 0 }}
      className="relative w-screen h-screen bg-transparent overflow-hidden flex items-center justify-center transition-opacity duration-450 ease-out"
    >
      {!videoReady && (
        <div
          className="absolute inset-0 flex items-center justify-center font-josefin-slab text-base tracking-wide pointer-events-none"
          style={{ color: palette.textHex }}
        >
          preparing film {slide.slideNumber}…
        </div>
      )}

      <video
        ref={videoRef}
        src={resolvedVideoSrc}
        data-volume-gain={clampPresentationVolume(globalVolume).toFixed(2)}
        data-paused={isPaused ? 'true' : 'false'}
        preload="auto"
        playsInline
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback nofullscreen"
        onLoadedData={markVideoReady}
        onCanPlay={markVideoReady}
        onEnded={() => {
          if (isActive) {
            onFinalVideoEnded?.();
          }
        }}
        className="w-full h-full object-contain sm:object-cover pointer-events-none select-none"
      >
        {resolvedSubtitleSrc && (
          <track
            kind="subtitles"
            src={resolvedSubtitleSrc}
            srcLang="en"
            label="English"
            default
          />
        )}
      </video>
    </div>
  );
});

function buildAssetManifest(): PresentationAssetDescriptor[] {
  const descriptors: PresentationAssetDescriptor[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: PresentationAssetDescriptor) => {
    if (seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    descriptors.push(item);
  };

  for (const videoUrl of PRESENTATION_VIDEO_URLS) {
    pushUnique({
      key: videoUrl,
      url: videoUrl,
      mimeType: 'video/mp4',
    });
  }

  for (const slide of PRESENTATION_SLIDES) {
    if (slide.kind === 'video' && slide.subtitleSrc) {
      pushUnique({
        key: slide.subtitleSrc,
        url: slide.subtitleSrc,
        mimeType: 'text/vtt',
        isSubtitle: true,
      });
    }
  }

  for (const track of Object.values(PRESENTATION_MUSIC_BY_THEME)) {
    if (track.mp3Src) {
      pushUnique({
        key: track.mp3Src,
        url: track.mp3Src,
        mimeType: track.mimeType ?? getAudioMimeTypeForPath(track.mp3Src),
      });
    }
  }

  for (const item of HONORABLE_MENTION_IMAGES) {
    pushUnique({
      key: item.src,
      url: item.src,
      mimeType: item.mimeType,
    });
  }

  for (const img of PRESENTATION_SLIDE_IMAGES) {
    pushUnique({
      key: img.src,
      url: img.src,
      mimeType: img.mimeType,
    });
  }

  return descriptors;
}

export const PresentationMode: React.FC<PresentationModeProps> = ({
  onReturnToAbyss,
}) => {
  const [phase, setPhase] = useState<PresentationPhase>('loading');
  const [loadAttempt, setLoadAttempt] = useState<number>(0);
  const [loadState, setLoadState] = useState<AssetLoadState>(() => ({
    progressPercent: 0,
    completedCount: 0,
    totalCount: buildAssetManifest().length,
    loadedBytes: 0,
    totalBytes: 0,
    isReady: false,
    error: null,
  }));

  const [inMemoryUrls, setInMemoryUrls] = useState<Record<string, string>>({});
  const [cachedSlideUrls, setCachedSlideUrls] = useState<Record<string, string>>({});
  const [cachedThumbUrls, setCachedThumbUrls] = useState<Record<string, string>>({});
  const [blobsDownloaded, setBlobsDownloaded] = useState<boolean>(false);
  const objectUrlsRef = useRef<string[]>([]);
  const cachedObjectUrlsRef = useRef<string[]>([]);
  const pinnedImagesRef = useRef<HTMLImageElement[]>([]);
  const readyVideosSetRef = useRef<Set<number>>(new Set());
  const videoWarmWaitersRef = useRef<Array<() => void>>([]);

  const [{ activeIndex, verticalDepth }, setCoord] = useState<{
    activeIndex: number;
    verticalDepth: number;
  }>({ activeIndex: 0, verticalDepth: 0 });
  const [showReturnButton, setShowReturnButton] = useState<boolean>(false);
  const [showReferences, setShowReferences] = useState<boolean>(false);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1440, height: 900 }
  );
  const [isExitingLoader, setIsExitingLoader] = useState<boolean>(false);
  const [isReturningToAbyss, setIsReturningToAbyss] = useState<boolean>(false);
  const [globalVolume, setGlobalVolume] = useState<number>(DEFAULT_PRESENTATION_VOLUME);
  const [isVolumeVisible, setIsVolumeVisible] = useState<boolean>(false);
  const [isVideoPaused, setIsVideoPaused] = useState<boolean>(false);
  const [enlargedHonorableIndex, setEnlargedHonorableIndex] = useState<number | null>(null);
  const [honorableSlideDirection, setHonorableSlideDirection] = useState<'next' | 'prev' | null>(
    null
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const backdropBaseRef = useRef<HTMLDivElement | null>(null);
  const backdropOverlayRef = useRef<HTMLDivElement | null>(null);
  const backdropColorRef = useRef<string>(getBackdropPaletteForSlideIndex(0, 0).backgroundHex);
  const backdropFadeAnimRef = useRef<Animation | null>(null);
  const dragBackdropStateRef = useRef<{
    active: boolean;
    baseHex: string;
    targetHex: string;
    progress: number;
  }>({
    active: false,
    baseHex: getBackdropPaletteForSlideIndex(0, 0).backgroundHex,
    targetHex: getBackdropPaletteForSlideIndex(0, 0).backgroundHex,
    progress: 0,
  });
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRafRef = useRef<number>(0);
  const endTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const volumeControlRef = useRef<HTMLDivElement | null>(null);
  const volumeAnimProgressRef = useRef<number>(0);
  const volumeHideTimerRef = useRef<number | null>(null);
  const isSliderAdjustingRef = useRef<boolean>(false);
  const wheelCooldownRef = useRef<number>(0);
  const honorableSwipeStartXRef = useRef<number | null>(null);
  const suppressHonorableLightboxClickRef = useRef<number>(0);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    lockedAxis: 'x' | 'y' | null;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    dx: 0,
    dy: 0,
    lockedAxis: null,
  });

  const handleVideoPrewarmReady = useCallback((slideNumber: number) => {
    readyVideosSetRef.current.add(slideNumber);
    if (readyVideosSetRef.current.size >= PRESENTATION_VIDEO_URLS.length) {
      const waiters = videoWarmWaitersRef.current.splice(0);
      for (const resolve of waiters) resolve();
    }
  }, []);

  const revokeAllObjectUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
    }
    objectUrlsRef.current = [];
    for (const url of cachedObjectUrlsRef.current) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
    }
    cachedObjectUrlsRef.current = [];
    pinnedImagesRef.current = [];
  }, []);

  const clearEndTimer = useCallback(() => {
    if (endTimerRef.current !== null) {
      window.clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
  }, []);

  const clearTransitionTimer = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  }, []);

  const clearVolumeHideTimer = useCallback(() => {
    if (volumeHideTimerRef.current !== null) {
      window.clearTimeout(volumeHideTimerRef.current);
      volumeHideTimerRef.current = null;
    }
  }, []);

  const scheduleVolumeAutoHide = useCallback(() => {
    clearVolumeHideTimer();
    volumeHideTimerRef.current = window.setTimeout(() => {
      volumeHideTimerRef.current = null;
      if (!isSliderAdjustingRef.current) {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && volumeControlRef.current?.contains(activeEl)) {
          activeEl.blur();
        }
        setIsVolumeVisible(false);
      }
    }, VOLUME_SLIDER_IDLE_HIDE_MS);
  }, [clearVolumeHideTimer]);

  const revealVolumeControl = useCallback(() => {
    setIsVolumeVisible(true);
    if (!isSliderAdjustingRef.current) {
      scheduleVolumeAutoHide();
    }
  }, [scheduleVolumeAutoHide]);

  const handleGlobalVolumeChange = useCallback(
    (nextVolume: number) => {
      const clamped = clampPresentationVolume(nextVolume);
      setGlobalVolume(clamped);
      revealVolumeControl();
    },
    [revealVolumeControl]
  );

  // Mute main website audio immediately on entry and restore + free memory on exit
  useEffect(() => {
    soundEngine.setExternalMute(true);
    return () => {
      clearEndTimer();
      clearTransitionTimer();
      clearVolumeHideTimer();
      clearSlideAtmosphereCache();
      presentationMusic.dispose();
      revokeAllObjectUrls();
      soundEngine.setExternalMute(false);
    };
  }, [clearEndTimer, clearTransitionTimer, clearVolumeHideTimer, revokeAllObjectUrls]);

  // Propagate global presentation volume to background music controller
  useEffect(() => {
    presentationMusic.setMasterVolume(globalVolume);
  }, [globalVolume]);

  // Position volume control cleanly off-screen synchronously before first presenting frame
  useLayoutEffect(() => {
    if (phase !== 'presenting') return;
    const el = volumeControlRef.current;
    if (!el) return;
    if (!isVolumeVisible && volumeAnimProgressRef.current === 0) {
      el.style.transform = 'translate3d(0, -64px, 0)';
      el.style.opacity = '0';
    }
  }, [phase, isVolumeVisible]);

  // Smoothly slide volume control into top-center view and back off-screen on idle
  useEffect(() => {
    if (phase !== 'presenting') return;
    const el = volumeControlRef.current;
    if (!el) return;

    const target = isVolumeVisible ? 1 : 0;
    const start = volumeAnimProgressRef.current;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const applyProgress = (p: number) => {
      volumeAnimProgressRef.current = p;
      const translateY = -64 * (1 - p);
      el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0)`;
      el.style.opacity = p.toFixed(3);
    };

    if (prefersReducedMotion || Math.abs(target - start) < 0.001) {
      applyProgress(target);
      return;
    }

    let rafId = 0;
    let done = false;
    const durationMs = isVolumeVisible ? 320 : 380;
    const startTime = performance.now();

    const finish = () => {
      if (done) return;
      done = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      applyProgress(target);
    };

    const step = () => {
      if (done) return;
      const raw = Math.min(1, Math.max(0, (performance.now() - startTime) / durationMs));
      const eased = 1 - Math.pow(1 - raw, 3);
      const current = start + (target - start) * eased;
      applyProgress(current);
      if (raw < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        finish();
      }
    };

    rafId = window.requestAnimationFrame(step);
    const safetyTimer = window.setTimeout(finish, durationMs + 48);
    return () => {
      done = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimer);
    };
  }, [phase, isVolumeVisible]);

  // Separate preloading screen: stream every presentation asset fully into RAM Blobs/Object URLs
  // using 6 MiB HTTP Range slices, then pre-bake all slide effects, warm audio tracks, fonts,
  // and pre-decode all 4 videos into memory before marking the construct ready.
  useEffect(() => {
    if (phase !== 'loading') return;

    const manifest = buildAssetManifest();
    const controller = new AbortController();
    readyVideosSetRef.current.clear();
    videoWarmWaitersRef.current = [];
    setBlobsDownloaded(false);

    setLoadState({
      progressPercent: 0,
      completedCount: 0,
      totalCount: manifest.length,
      loadedBytes: 0,
      totalBytes: 0,
      isReady: false,
      error: null,
    });

    const warmPresentationFonts = async () => {
      if (typeof document === 'undefined' || !('fonts' in document)) return;
      try {
        await Promise.race([
          Promise.allSettled([
            document.fonts.load('400 36px "Redaction 35"'),
            document.fonts.load('300 24px "Josefin Slab"'),
            document.fonts.load('500 24px "Josefin Slab"'),
            document.fonts.load('700 24px "Josefin Slab"'),
            document.fonts.load('italic 700 24px "Josefin Slab"'),
            document.fonts.load('400 14px "IBM Plex Mono"'),
            document.fonts.load('400 72px "Ballet"'),
            document.fonts.ready,
          ]),
          new Promise((r) => window.setTimeout(r, 1200)),
        ]);
      } catch {
        // Ignore font load errors gracefully
      }
    };

    preloadPresentationAssets(manifest, controller.signal, (progress) => {
      if (controller.signal.aborted) return;
      setLoadState({
        ...progress,
        // Keep loader at 99% until effects, audio tracks, and fonts finish warming
        progressPercent: Math.min(99, progress.progressPercent),
        isReady: false,
        error: null,
      });
    })
      .then(async ({ urlMap, createdUrls }) => {
        if (controller.signal.aborted) {
          for (const url of createdUrls) URL.revokeObjectURL(url);
          return;
        }
        revokeAllObjectUrls();
        objectUrlsRef.current = createdUrls;
        setInMemoryUrls(urlMap);
        setBlobsDownloaded(true);

        // Pre-bake compact atmosphere canvas effects & particle pools synchronously for current viewport
        warmSlideAtmosphereCache(window.innerWidth, window.innerHeight);

        const [, , imageCache] = await Promise.all([
          warmPresentationFonts(),
          presentationMusic.warmThemes(urlMap),
          buildCachedPresentationImages(
            PRESENTATION_SLIDE_IMAGES,
            HONORABLE_MENTION_IMAGES,
            urlMap,
            window.innerWidth,
            window.innerHeight,
            controller.signal
          ),
        ]);

        if (controller.signal.aborted) {
          for (const url of imageCache.createdObjectUrls) URL.revokeObjectURL(url);
          return;
        }

        cachedObjectUrlsRef.current = imageCache.createdObjectUrls;
        pinnedImagesRef.current = imageCache.pinnedImages;
        setCachedSlideUrls(imageCache.slideUrls);
        setCachedThumbUrls(imageCache.thumbUrls);

        setLoadState((prev) => ({
          ...prev,
          progressPercent: 100,
          completedCount: manifest.length,
          isReady: true,
          error: null,
        }));
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setLoadState((prev) => ({
          ...prev,
          error: err instanceof Error ? err.message : 'could not load presentation assets',
        }));
      });

    return () => {
      controller.abort();
      const waiters = videoWarmWaitersRef.current.splice(0);
      for (const resolve of waiters) resolve();
    };
  }, [phase, loadAttempt, revokeAllObjectUrls]);

  // Control quiet section background music once actively presenting
  useEffect(() => {
    if (phase !== 'presenting') {
      presentationMusic.stop();
      return;
    }
    const theme = getThemeForSlideIndex(activeIndex);
    if (shouldPlayPresentationMusic(activeIndex)) {
      presentationMusic.playTheme(theme, inMemoryUrls);
    } else {
      presentationMusic.stop();
    }
  }, [phase, activeIndex, inMemoryUrls]);

  // Reset per-slide completion, references modal, video pause & enlarged gallery state whenever active slide changes
  useEffect(() => {
    clearEndTimer();
    setShowReturnButton(false);
    setShowReferences(false);
    setIsVideoPaused(false);
    if (activeIndex !== HONORABLE_MENTIONS_SLIDE_INDEX) {
      setEnlargedHonorableIndex(null);
      setHonorableSlideDirection(null);
    }
  }, [activeIndex, clearEndTimer]);

  const totalHonorable = HONORABLE_MENTION_IMAGES.length;
  const enlargedHonorableImage: HonorableMentionItem | null =
    enlargedHonorableIndex !== null ? HONORABLE_MENTION_IMAGES[enlargedHonorableIndex] ?? null : null;

  const goPrevHonorable = useCallback(() => {
    setHonorableSlideDirection('prev');
    setEnlargedHonorableIndex((prev) =>
      prev === null ? null : (prev - 1 + totalHonorable) % totalHonorable
    );
  }, [totalHonorable]);

  const goNextHonorable = useCallback(() => {
    setHonorableSlideDirection('next');
    setEnlargedHonorableIndex((prev) => (prev === null ? null : (prev + 1) % totalHonorable));
  }, [totalHonorable]);

  const closeHonorableLightbox = useCallback(() => {
    setEnlargedHonorableIndex(null);
    setHonorableSlideDirection(null);
  }, []);

  const stepCoord = useCallback((dRow: number, dCol: number) => {
    setCoord((prev) => movePresentationCoord(prev.activeIndex, prev.verticalDepth, dRow, dCol));
  }, []);

  const handleSlide12Ended = useCallback(() => {
    clearEndTimer();
    endTimerRef.current = window.setTimeout(() => {
      setShowReturnButton(true);
    }, END_RETURN_DELAY_MS);
  }, [clearEndTimer]);

  const handleContinueToPresentation = useCallback(() => {
    if (isExitingLoader || !loadState.isReady) return;
    presentationMusic.unlock();
    setIsExitingLoader(true);
    clearTransitionTimer();
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      setCoord({ activeIndex: 0, verticalDepth: 0 });
      setIsExitingLoader(false);
      setPhase('presenting');
    }, 400);
  }, [clearTransitionTimer, isExitingLoader, loadState.isReady]);

  const handleReturnToAbyssClick = useCallback(() => {
    if (isReturningToAbyss) return;
    clearEndTimer();
    setIsReturningToAbyss(true);
    clearTransitionTimer();
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      clearSlideAtmosphereCache();
      presentationMusic.dispose();
      revokeAllObjectUrls();
      soundEngine.setExternalMute(false);
      onReturnToAbyss();
    }, 420);
  }, [clearEndTimer, clearTransitionTimer, isReturningToAbyss, onReturnToAbyss, revokeAllObjectUrls]);

  // Keyboard navigation (ArrowLeft / ArrowRight / ArrowUp / ArrowDown / Escape for lightbox) and 'k' pause toggle for video slides
  useEffect(() => {
    if (phase !== 'presenting') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (showReferences) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setShowReferences(false);
        }
        return;
      }

      if (enlargedHonorableIndex !== null) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeHonorableLightbox();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goPrevHonorable();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goNextHonorable();
        }
        return;
      }

      const hasModifier = e.metaKey || e.ctrlKey || e.altKey;
      if (!hasModifier && !e.repeat && (e.key.toLowerCase() === 'k' || e.code === 'KeyK')) {
        if (isVideoSlideIndex(activeIndex)) {
          e.preventDefault();
          setIsVideoPaused((prev) =>
            nextVideoPauseStateForKey('k', activeIndex, prev, false)
          );
          return;
        }
      }
      if (
        isVolumeVisible &&
        (e.target as HTMLElement | null)?.closest('[data-volume-control]')
      ) {
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepCoord(-1, 0);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepCoord(1, 0);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepCoord(0, -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepCoord(0, 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    activeIndex,
    stepCoord,
    isVolumeVisible,
    showReferences,
    enlargedHonorableIndex,
    closeHonorableLightbox,
    goPrevHonorable,
    goNextHonorable,
  ]);

  useEffect(() => {
    const onResize = () => {
      setViewportSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Pure compositor-thread opacity crossfade for full-screen backdrop color transitions (zero CPU paint)
  useLayoutEffect(() => {
    const nextHex = getBackdropPaletteForSlideIndex(activeIndex, verticalDepth).backgroundHex;
    const prevHex = backdropColorRef.current;
    backdropColorRef.current = nextHex;

    const baseEl = backdropBaseRef.current;
    const overlayEl = backdropOverlayRef.current;
    if (!baseEl || !overlayEl) return;

    const dragSnapshot = dragBackdropStateRef.current;
    dragBackdropStateRef.current.active = false;

    if (prevHex === nextHex) {
      if (!dragSnapshot.active) {
        baseEl.style.backgroundColor = nextHex;
        overlayEl.style.opacity = '0';
      }
      return;
    }

    backdropFadeAnimRef.current?.cancel();
    backdropFadeAnimRef.current = null;

    const startOpacity =
      dragSnapshot.active && dragSnapshot.targetHex === nextHex ? dragSnapshot.progress : 0;

    baseEl.style.backgroundColor = prevHex;
    overlayEl.style.backgroundColor = nextHex;

    if (typeof overlayEl.animate === 'function') {
      const anim = overlayEl.animate(
        [{ opacity: startOpacity }, { opacity: 1 }],
        {
          duration: 640,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        }
      );
      backdropFadeAnimRef.current = anim;
      anim.onfinish = () => {
        if (backdropFadeAnimRef.current !== anim) return;
        backdropFadeAnimRef.current = null;
        if (backdropBaseRef.current) {
          backdropBaseRef.current.style.backgroundColor = nextHex;
        }
        if (backdropOverlayRef.current) {
          backdropOverlayRef.current.style.opacity = '0';
        }
        try {
          anim.cancel();
        } catch {
          // Ignore
        }
      };
    } else {
      baseEl.style.backgroundColor = nextHex;
      overlayEl.style.opacity = '0';
    }
  }, [activeIndex, verticalDepth]);

  // Zero-re-render pointer drag: updates track transform & GPU-only backdrop opacity directly via rAF
  useEffect(() => {
    if (phase !== 'presenting') return;

    const applyLiveDragStyles = () => {
      dragRafRef.current = 0;
      const { x, y } = dragOffsetRef.current;
      const track = trackRef.current;
      if (track) {
        track.style.transition = 'none';
        track.style.transform = `translate3d(calc(${-activeIndex * 100}vw + ${x}px), calc(${-verticalDepth * 100}vh + ${y}px), 0)`;
      }

      const dragTarget = getDragBackdropTarget(
        activeIndex,
        x,
        viewportSize.width,
        verticalDepth,
        y,
        viewportSize.height
      );
      dragBackdropStateRef.current = {
        active: true,
        baseHex: dragTarget.baseHex,
        targetHex: dragTarget.targetHex,
        progress: dragTarget.progress,
      };
      backdropFadeAnimRef.current?.cancel();
      backdropFadeAnimRef.current = null;

      if (backdropBaseRef.current && backdropOverlayRef.current) {
        if (backdropBaseRef.current.style.backgroundColor !== dragTarget.baseHex) {
          backdropBaseRef.current.style.backgroundColor = dragTarget.baseHex;
        }
        if (backdropOverlayRef.current.style.backgroundColor !== dragTarget.targetHex) {
          backdropOverlayRef.current.style.backgroundColor = dragTarget.targetHex;
        }
        backdropOverlayRef.current.style.opacity = dragTarget.progress.toFixed(3);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      if (dragRef.current.pointerId !== null && e.pointerId !== dragRef.current.pointerId) return;
      const rawDx = e.clientX - dragRef.current.startX;
      const rawDy = e.clientY - dragRef.current.startY;

      if (!dragRef.current.lockedAxis && Math.hypot(rawDx, rawDy) > 6) {
        dragRef.current.lockedAxis = Math.abs(rawDx) > Math.abs(rawDy) ? 'x' : 'y';
      }

      const axis = dragRef.current.lockedAxis;
      const lockedDx = axis === 'x' && verticalDepth === 0 ? rawDx : 0;
      const lockedDy =
        axis === 'y' && getMaxVerticalDepthForSlide(activeIndex) > 0 ? rawDy : 0;

      dragRef.current.dx = lockedDx;
      dragRef.current.dy = lockedDy;
      dragOffsetRef.current.x = lockedDx * 0.42;
      dragOffsetRef.current.y = lockedDy * 0.42;
      if (dragRafRef.current === 0) {
        dragRafRef.current = window.requestAnimationFrame(applyLiveDragStyles);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      if (dragRef.current.pointerId !== null && e.pointerId !== dragRef.current.pointerId) return;

      const { dx, dy } = dragRef.current;
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.dx = 0;
      dragRef.current.dy = 0;
      dragRef.current.lockedAxis = null;
      if (dragRafRef.current !== 0) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = 0;
      }
      dragOffsetRef.current.x = 0;
      dragOffsetRef.current.y = 0;

      const { dRow, dCol } = resolveSwipeDelta(dx, dy, 24);
      const nextCoord =
        dRow !== 0 || dCol !== 0
          ? movePresentationCoord(activeIndex, verticalDepth, dRow, dCol)
          : { activeIndex, verticalDepth };

      const track = trackRef.current;
      if (track) {
        track.style.transition = 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)';
        track.style.transform = `translate3d(${-nextCoord.activeIndex * 100}vw, ${-nextCoord.verticalDepth * 100}vh, 0)`;
      }

      if (dRow !== 0 || dCol !== 0) {
        stepCoord(dRow, dCol);
      } else if (dragBackdropStateRef.current.active) {
        const startProgress = dragBackdropStateRef.current.progress;
        dragBackdropStateRef.current.active = false;
        const overlayEl = backdropOverlayRef.current;
        if (overlayEl && typeof overlayEl.animate === 'function' && startProgress > 0) {
          backdropFadeAnimRef.current?.cancel();
          const anim = overlayEl.animate(
            [{ opacity: startProgress }, { opacity: 0 }],
            { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
          );
          backdropFadeAnimRef.current = anim;
          anim.onfinish = () => {
            if (backdropFadeAnimRef.current !== anim) return;
            backdropFadeAnimRef.current = null;
            if (backdropOverlayRef.current) {
              backdropOverlayRef.current.style.opacity = '0';
            }
            try {
              anim.cancel();
            } catch {
              // Ignore
            }
          };
        } else if (overlayEl) {
          overlayEl.style.opacity = '0';
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    return () => {
      if (dragRafRef.current !== 0) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = 0;
      }
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [phase, activeIndex, verticalDepth, viewportSize.width, viewportSize.height, stepCoord]);

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'presenting' || enlargedHonorableIndex !== null || showReferences) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, [data-no-drag]')) return;

    if (shouldPlayPresentationMusic(activeIndex)) {
      presentationMusic.playTheme(getThemeForSlideIndex(activeIndex), inMemoryUrls);
    }

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      lockedAxis: null,
    };
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (phase !== 'presenting' || enlargedHonorableIndex !== null || showReferences) return;
    const now = performance.now();
    if (now - wheelCooldownRef.current < 480) return;

    if (getMaxVerticalDepthForSlide(activeIndex) > 0) {
      if (Math.abs(e.deltaX) > 22 || Math.abs(e.deltaY) > 22) {
        const { dRow, dCol } = resolveSwipeDelta(-e.deltaX * 1.6, -e.deltaY * 1.6, 24);
        if (dRow !== 0 || dCol !== 0) {
          wheelCooldownRef.current = now;
          stepCoord(dRow, dCol);
        }
      }
      return;
    }

    const primaryDelta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primaryDelta) > 22) {
      wheelCooldownRef.current = now;
      stepCoord(0, primaryDelta > 0 ? 1 : -1);
    }
  };

  const hasLoadedUrls = Object.keys(inMemoryUrls).length > 0;
  const activeSectionTheme = getThemeForSlideIndex(activeIndex);
  const isVideoActive = isVideoSlideIndex(activeIndex);
  const shouldShowAtmosphere =
    phase === 'presenting' && !isIntroSlideIndex(activeIndex) && !isVideoActive;
  const isPurpleCrtOverlayActive =
    phase === 'presenting' &&
    (activeIndex === PURPLE_ONE_SLIDE_INDEX || activeIndex === PURPLE_TWO_SLIDE_INDEX);
  const liveBackdropPalette = getBackdropPaletteForSlideIndex(activeIndex, verticalDepth);
  const volumePercent = Math.round(clampPresentationVolume(globalVolume) * 100);
  const volumeTrackFillPct = (volumePercent / 200) * 100;

  const loadedMb = (loadState.loadedBytes / (1024 * 1024)).toFixed(1);
  const totalMb =
    loadState.totalBytes > 0 ? (loadState.totalBytes / (1024 * 1024)).toFixed(1) : '—';

  return (
    <div className="fixed inset-0 z-50 w-screen h-screen bg-[#000000] overflow-hidden">
      {/* Keep active slide +/- 1 horizontal neighbor + downward panels mounted in RAM while hidden behind loader until ready */}
      {hasLoadedUrls && (
        <div
          ref={containerRef}
          role="region"
          aria-label="a special presentation"
          aria-hidden={phase !== 'presenting' ? 'true' : undefined}
          data-testid="presentation-mode"
          data-active-slide={activeIndex + 1}
          data-vertical-depth={verticalDepth}
          data-section-theme={activeSectionTheme}
          data-video-paused={isVideoActive && isVideoPaused ? 'true' : 'false'}
          onPointerDown={handleContainerPointerDown}
          onWheel={handleWheel}
          style={{
            backgroundColor: 'transparent',
            color: liveBackdropPalette.textHex,
            visibility: phase === 'presenting' ? 'visible' : 'hidden',
            pointerEvents: phase === 'presenting' ? 'auto' : 'none',
          }}
          className={`relative w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing ${
            phase === 'presenting' ? 'animate-presentation-enter' : ''
          }`}
        >
      {/* Pure GPU compositor backdrop layers (zero CPU background-color repaints during transitions) */}
      <div
        ref={backdropBaseRef}
        aria-hidden="true"
        className="absolute inset-0 z-0 pointer-events-none select-none bg-[#000000]"
      />
      <div
        ref={backdropOverlayRef}
        aria-hidden="true"
        className="absolute inset-0 z-0 pointer-events-none select-none will-change-[opacity] opacity-0"
      />

      {/* Shared persistent section atmosphere with 2D parallax */}
      <SlideAtmosphereCanvas
        theme={activeSectionTheme}
        isActive={shouldShowAtmosphere}
        slideOffset={activeIndex}
        verticalOffset={verticalDepth}
        suppressOverlayParticles={isPurpleCrtOverlayActive}
        dragOffsetRef={dragOffsetRef}
      />

      {/* Single-pass rain + CRT sweep & scanlines over Purple Slide 1 (plus downward panels) and Purple Slide 2 */}
      <SlideAtmosphereCanvas
        theme="magenta"
        overlayMode="rain-crt-only"
        isActive={isPurpleCrtOverlayActive}
        slideOffset={activeIndex}
        verticalOffset={verticalDepth}
        dragOffsetRef={dragOffsetRef}
      />

      {/* Viewport-sized 2D slide track with windowed slide mounting (no oversized 1800vw compositor layer) */}
      <div
        ref={trackRef}
        style={{
          transform: `translate3d(${-activeIndex * 100}vw, ${-verticalDepth * 100}vh, 0)`,
          transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative z-10 w-screen h-screen will-change-transform"
      >
        {PRESENTATION_SLIDES.map((slide: PresentationSlide, idx: number) => {
          const isActiveSlide = phase === 'presenting' && idx === activeIndex && verticalDepth === 0;
          const isNearActive =
            shouldMountSlideInWindow(idx, activeIndex, 1) &&
            (verticalDepth === 0 || idx === activeIndex);
          if (!isNearActive) return null;

          const slidePalette = getPaletteForSlideIndex(idx);
          const backdropPalette = getBackdropPaletteForSlideIndex(idx, 0);

          return (
            <React.Fragment key={slide.slideNumber}>
              <section
                aria-label={`Presentation slide ${slide.slideNumber} of ${TOTAL_PRESENTATION_SLIDES}`}
                aria-hidden={phase !== 'presenting' ? 'true' : undefined}
                data-testid={`presentation-slide-${slide.slideNumber}`}
                style={{
                  left: `${idx * 100}vw`,
                  backgroundColor: 'transparent',
                  color: isActiveSlide ? backdropPalette.textHex : slidePalette.textHex,
                  opacity: isActiveSlide ? 1 : 0.92,
                  transition: 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="absolute top-0 w-screen h-screen overflow-hidden flex items-center justify-center"
              >
                {slide.kind !== 'intro' && slide.kind !== 'video' && (
                  <>
                    <div
                      aria-hidden="true"
                      style={{
                        background: `linear-gradient(to bottom, transparent 4%, ${slidePalette.borderHex} 22%, ${slidePalette.borderHex} 78%, transparent 96%)`,
                        opacity: 0.78,
                      }}
                      className="absolute left-0 top-0 bottom-0 w-px pointer-events-none"
                    />
                    <div
                      aria-hidden="true"
                      style={{
                        background: `linear-gradient(to right, ${slidePalette.borderHex}, transparent)`,
                        opacity: 0.18,
                      }}
                      className="absolute left-0 top-0 bottom-0 w-36 pointer-events-none"
                    />
                  </>
                )}

                {slide.kind === 'intro' ? (
                  <>
                    <div className="relative z-10 w-full max-w-3xl px-7 sm:px-20 md:px-24 sm:-translate-x-10 md:-translate-x-14 flex flex-col items-start text-left gap-6">
                      <h2 className="font-redaction-35 text-[3.375rem] sm:text-[4.5rem] md:text-[5.625rem] font-normal tracking-tight text-[#EAE6DF] leading-[1.08]">
                        {slide.title}
                      </h2>
                      <p className="m-0 font-josefin-slab font-light text-[1.875rem] sm:text-[2.25rem] md:text-[2.55rem] text-[#EAE6DF]/85 leading-relaxed tracking-wide">
                        {slide.subtitle}
                      </p>
                    </div>
                    {slide.signature && (
                      <p
                        data-testid="presentation-intro-signature"
                        className="m-0 absolute z-10 bottom-8 sm:bottom-12 right-[10%] sm:right-[14%] md:right-[16%] font-ballet font-normal text-5xl sm:text-7xl md:text-[6.25rem] tracking-wide leading-none text-[#EAE6DF]/85 select-none pointer-events-none"
                      >
                        {slide.signature}
                      </p>
                    )}
                  </>
                ) : slide.kind === 'character' ? (
                  (() => {
                    const isG3Asset = slide.image.src.includes('g3_');
                    const isY1Asset = slide.image.src.includes('y1_');
                    const isY2Asset = slide.image.src.includes('y2_');
                    const isR1Asset = slide.image.src.includes('r1_');
                    const resolvedImgSrc =
                      cachedSlideUrls[slide.image.src] ??
                      inMemoryUrls[slide.image.src] ??
                      slide.image.src;
                    const imageSizeClass = isG3Asset
                      ? 'h-[34vh] sm:h-[46vh] md:h-[58vh] max-w-full w-auto'
                      : isY1Asset
                        ? 'h-[36vh] sm:h-[48vh] md:h-[67vh] max-w-full w-auto'
                        : isY2Asset
                          ? 'h-[36vh] sm:h-[47vh] md:h-[59vh] max-w-full w-auto'
                          : isR1Asset
                            ? 'max-h-[36vh] sm:max-h-[46vh] md:max-h-[66vh] w-full max-w-full'
                            : 'max-h-[32vh] sm:max-h-[42vh] md:max-h-[60vh] max-w-full w-auto';

                    const imageEl = (
                      <div
                        className={`flex items-center justify-center ${
                          slide.layout === 'text-left-image-right' ? 'order-2' : 'order-1'
                        }`}
                      >
                        <img
                          src={resolvedImgSrc}
                          alt={slide.image.alt}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          draggable={false}
                          style={isG3Asset ? undefined : { borderColor: slidePalette.borderHex }}
                          className={`rounded-sm object-contain pointer-events-none select-none ${
                            isG3Asset ? '' : 'border shadow-[0_18px_45px_rgba(0,0,0,0.28)]'
                          } ${imageSizeClass}`}
                        />
                      </div>
                    );

                    const textEl = (
                      <div
                        className={`flex flex-col gap-5 sm:gap-6 text-left ${
                          slide.layout === 'text-left-image-right' ? 'order-1' : 'order-2'
                        }`}
                      >
                        {slide.header && slide.headerPlacement === 'above-text' && (
                          <h2 className="font-redaction-35 text-[1.85rem] sm:text-[2.65rem] lg:text-[3.15rem] font-normal tracking-tight leading-[1.12] m-0">
                            {slide.header}
                          </h2>
                        )}
                        <div className="flex flex-col gap-4 sm:gap-6 font-josefin-slab font-medium text-[1.14rem] sm:text-[1.5rem] lg:text-[1.78rem] leading-[1.52] tracking-[0.008em]">
                          {slide.paragraphs.map((paragraph, pIdx) => (
                            <p key={pIdx} className="m-0">
                              {paragraph
                                .split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*)/g)
                                .map((segment, segIdx) => {
                                  if (
                                    segment.startsWith('***') &&
                                    segment.endsWith('***') &&
                                    segment.length > 6
                                  ) {
                                    return (
                                      <strong key={segIdx} className="font-bold italic">
                                        {segment.slice(3, -3)}
                                      </strong>
                                    );
                                  }
                                  if (
                                    segment.startsWith('**') &&
                                    segment.endsWith('**') &&
                                    segment.length > 4
                                  ) {
                                    return (
                                      <strong key={segIdx} className="font-bold">
                                        {segment.slice(2, -2)}
                                      </strong>
                                    );
                                  }
                                  return segment;
                                })}
                            </p>
                          ))}
                        </div>
                        {slide.quote && (
                          <blockquote
                            style={{
                              borderColor: slidePalette.borderHex,
                              color: slidePalette.mutedTextHex,
                            }}
                            className="m-0 mt-1 border-l-2 pl-4 sm:pl-5 font-josefin-slab italic font-medium text-[1.12rem] sm:text-[1.42rem] lg:text-[1.68rem] leading-[1.46]"
                          >
                            {slide.quote}
                          </blockquote>
                        )}
                      </div>
                    );

                    return (
                      <article
                        className={`relative z-10 w-full px-6 sm:px-14 lg:px-20 pt-8 pb-10 sm:py-12 flex flex-col gap-5 sm:gap-8 text-left ${
                          isR1Asset ? 'max-w-[1380px]' : 'max-w-[1300px]'
                        }`}
                      >
                        {slide.header && slide.headerPlacement === 'top' && (
                          <header className="flex items-baseline justify-start">
                            <h2 className="font-redaction-35 text-[1.85rem] sm:text-[2.65rem] lg:text-[3.35rem] font-normal tracking-tight leading-[1.12] m-0">
                              {slide.header}
                            </h2>
                          </header>
                        )}
                        <div
                          className={`grid grid-cols-1 gap-6 sm:gap-9 md:gap-12 items-center ${
                            isR1Asset ? 'md:grid-cols-[0.78fr_1.22fr]' : 'md:grid-cols-2 md:gap-14'
                          }`}
                        >
                          {textEl}
                          {imageEl}
                        </div>
                      </article>
                    );
                  })()
                ) : slide.kind === 'gallery' ? (
                  <div
                    style={{
                      color: slidePalette.textHex,
                    }}
                    className="relative z-10 w-full max-w-[1380px] h-full max-h-full px-3 sm:px-6 lg:px-10 phone-landscape:!px-6 flex flex-col"
                  >
                    <div aria-hidden="true" className="flex-1 basis-0 min-h-4 sm:min-h-6 phone-landscape:!min-h-2 shrink-0" />
                    <header className="flex items-baseline justify-start shrink-0">
                      <h2 className="font-redaction-35 text-[1.75rem] sm:text-[2.5rem] lg:text-[2.85rem] phone-landscape:!text-xl font-normal tracking-tight leading-none m-0">
                        {slide.title}
                      </h2>
                    </header>
                    <div aria-hidden="true" className="flex-1 basis-0 min-h-2 sm:min-h-3 phone-landscape:!min-h-1.5 shrink-0" />

                    <div className="shrink min-h-0 flex items-center justify-center w-full overflow-hidden">
                      <div
                        data-testid="honorable-gallery-grid"
                        className="flex flex-wrap md:flex-col items-center justify-center content-center gap-1.5 sm:gap-2.5 md:gap-3 phone-landscape:!gap-1.5 w-full"
                      >
                        {[
                          slide.images.slice(0, 5),
                          slide.images.slice(5, 10),
                          slide.images.slice(10, 14),
                        ].map((rowItems, rowIdx) => (
                          <div
                            key={rowIdx}
                            className="contents md:flex md:items-stretch md:justify-center md:gap-3 md:w-full"
                          >
                            {rowItems.map((item) => {
                              const imgIdx = slide.images.indexOf(item);
                              const resolvedSrc =
                                cachedThumbUrls[item.src] ?? inMemoryUrls[item.src] ?? item.src;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  data-no-drag
                                  onClick={() => {
                                    setHonorableSlideDirection(null);
                                    setEnlargedHonorableIndex(imgIdx);
                                  }}
                                  aria-label={`Enlarge ${item.title} (${imgIdx + 1})`}
                                  style={{
                                    borderColor: slidePalette.borderHex,
                                    backgroundColor: 'rgba(255, 253, 248, 0.78)',
                                  }}
                                  className="group cursor-zoom-in rounded-sm overflow-hidden border p-1 sm:p-1.5 phone-landscape:!p-0.5 hover:border-[#171512] hover:bg-white transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#171512] flex flex-col items-center justify-start shrink-0 w-[31.5%] sm:w-[23.5%] md:w-[calc((100%-3rem)/5)] md:max-w-[254px] phone-landscape:!w-[13%]"
                                >
                                  <div className="shrink-0 w-full h-[6.4vh] sm:h-[9.4vh] md:h-[min(140px,15.2vh)] phone-landscape:!h-[13vh] flex items-center justify-center overflow-hidden">
                                    <img
                                      src={resolvedSrc}
                                      alt={item.alt}
                                      decoding="async"
                                      referrerPolicy="no-referrer"
                                      draggable={false}
                                      className="rounded-sm max-h-full max-w-full w-auto h-auto object-contain pointer-events-none select-none transition-transform duration-200 group-hover:scale-[1.02]"
                                    />
                                  </div>
                                  <span
                                    style={{ color: slidePalette.textHex }}
                                    className="mt-1 md:mt-1.5 flex-1 w-full px-0.5 flex items-center justify-center text-center font-josefin-slab font-bold text-[11.5px] sm:text-[13.5px] md:text-[15.5px] lg:text-[17px] phone-landscape:!text-[10px] leading-[1.16] tracking-[0.005em]"
                                  >
                                    {item.title}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div aria-hidden="true" className="flex-1 basis-0 min-h-3 sm:min-h-5 phone-landscape:!min-h-2 shrink-0" />
                  </div>
                ) : slide.kind === 'statement' ? (
                  <div
                    style={{
                      color: slidePalette.textHex,
                    }}
                    className="relative z-10 w-full max-w-6xl px-8 sm:px-16 flex items-center justify-center text-center"
                  >
                    <h2 className="font-redaction-35 text-[2.75rem] sm:text-[4.25rem] md:text-[5rem] lg:text-[5.75rem] font-normal tracking-tight leading-[1.08]">
                      {slide.text}
                    </h2>
                  </div>
                ) : slide.kind === 'purple-hero' ? (
                  <div
                    style={{
                      color: slidePalette.textHex,
                    }}
                    className="relative z-10 w-full max-w-[96vw] px-4 sm:px-10 py-6 flex flex-col items-center justify-center gap-4 sm:gap-6"
                  >
                    <header className="w-full flex items-baseline justify-center text-center">
                      <h2 className="font-redaction-35 text-[1.85rem] sm:text-[2.65rem] lg:text-[3.35rem] font-normal tracking-tight leading-[1.12] m-0">
                        {slide.header}
                      </h2>
                    </header>
                    <img
                      src={
                        cachedSlideUrls[slide.image.src] ??
                        inMemoryUrls[slide.image.src] ??
                        slide.image.src
                      }
                      alt={slide.image.alt}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="rounded-sm max-h-[68vh] sm:max-h-[75vh] md:max-h-[79vh] max-w-[94vw] w-auto object-contain pointer-events-none select-none"
                    />
                  </div>
                ) : slide.kind === 'purple-duo' ? (
                  <div
                    style={{
                      color: slidePalette.textHex,
                    }}
                    className="relative z-10 w-full h-full px-2 sm:px-3 lg:px-4 pt-8 sm:pt-10 md:pt-12 pb-2 md:pb-0 flex flex-col items-center"
                  >
                    <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 md:gap-3 items-start shrink-0">
                      <div className="flex flex-col items-center justify-start gap-2 sm:gap-3 w-full">
                        <h2 className="font-redaction-35 text-[2rem] sm:text-[2.75rem] lg:text-[3.35rem] font-normal tracking-tight leading-none text-center m-0">
                          JOI
                        </h2>
                        <img
                          src={
                            cachedSlideUrls[slide.leftImage.src] ??
                            inMemoryUrls[slide.leftImage.src] ??
                            slide.leftImage.src
                          }
                          alt={slide.leftImage.alt}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="rounded-sm w-auto max-w-full max-h-[28vh] sm:max-h-[34vh] md:max-h-none md:h-[min(64vh,27.2vw)] object-contain pointer-events-none select-none"
                        />
                      </div>
                      <div className="flex flex-col items-center justify-start gap-2 sm:gap-3 w-full">
                        <h2 className="font-redaction-35 text-[2rem] sm:text-[2.75rem] lg:text-[3.35rem] font-normal tracking-tight leading-none text-center m-0">
                          K
                        </h2>
                        <img
                          src={
                            cachedSlideUrls[slide.rightImage.src] ??
                            inMemoryUrls[slide.rightImage.src] ??
                            slide.rightImage.src
                          }
                          alt={slide.rightImage.alt}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="rounded-sm w-auto max-w-full max-h-[28vh] sm:max-h-[34vh] md:max-h-none md:h-[min(64vh,27.2vw)] object-contain pointer-events-none select-none"
                        />
                      </div>
                    </div>
                    <div className="w-full flex-1 flex items-center justify-center px-4">
                      <p
                        style={{ color: slidePalette.textHex }}
                        className="m-0 font-josefin-slab italic font-medium text-[1.06rem] sm:text-[1.65rem] md:text-[2.05rem] leading-snug tracking-wide text-center"
                      >
                        {slide.quote}
                      </p>
                    </div>
                  </div>
                ) : (
                  <VideoSlideFrame
                    slide={slide}
                    resolvedVideoSrc={inMemoryUrls[slide.videoSrc] ?? slide.videoSrc}
                    resolvedSubtitleSrc={
                      slide.subtitleSrc
                        ? (inMemoryUrls[slide.subtitleSrc] ?? slide.subtitleSrc)
                        : undefined
                    }
                    isActive={isActiveSlide}
                    isPaused={isActiveSlide && isVideoPaused}
                    globalVolume={globalVolume}
                    palette={backdropPalette}
                    onVideoReady={handleVideoPrewarmReady}
                    onFinalVideoEnded={
                      idx === FINAL_PRESENTATION_SLIDE_INDEX ? handleSlide12Ended : undefined
                    }
                  />
                )}
              </section>

              {(slide.kind === 'statement' || slide.kind === 'character') &&
                slide.downwardSlides?.map((downSlide: DownwardStatementSlide) => {
                  const isDownwardActive =
                    phase === 'presenting' &&
                    idx === activeIndex &&
                    verticalDepth === downSlide.row;
                  const isNearDownward =
                    activeIndex === idx &&
                    Math.abs(downSlide.row - verticalDepth) <= 1;
                  if (!isNearDownward) return null;

                  return (
                    <section
                      key={downSlide.id}
                      aria-label={`Presentation slide ${slide.slideNumber} panel ${downSlide.row}`}
                      aria-hidden={phase !== 'presenting' ? 'true' : undefined}
                      data-testid={
                        slide.kind === 'statement'
                          ? `presentation-ivory-downward-${downSlide.row}`
                          : `presentation-slide-${slide.slideNumber}-downward-${downSlide.row}`
                      }
                      style={{
                        left: `${idx * 100}vw`,
                        top: `${downSlide.row * 100}vh`,
                        backgroundColor: 'transparent',
                        color: slidePalette.textHex,
                        opacity: isDownwardActive ? 1 : 0.92,
                        transition: 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                      className="absolute w-screen h-screen overflow-hidden flex items-center justify-center"
                    >
                      <div
                        aria-hidden="true"
                        style={{
                          background: `linear-gradient(to bottom, transparent 4%, ${slidePalette.borderHex} 22%, ${slidePalette.borderHex} 78%, transparent 96%)`,
                          opacity: 0.78,
                        }}
                        className="absolute left-0 top-0 bottom-0 w-px pointer-events-none"
                      />
                      <div
                        aria-hidden="true"
                        style={{
                          background: `linear-gradient(to right, ${slidePalette.borderHex}, transparent)`,
                          opacity: 0.18,
                        }}
                        className="absolute left-0 top-0 bottom-0 w-36 pointer-events-none"
                      />
                      <div className="relative z-10 w-full max-w-6xl px-8 sm:px-16 flex items-center justify-center text-center">
                        <h2 className="font-redaction-35 text-[2.75rem] sm:text-[4.25rem] md:text-[5rem] lg:text-[5.75rem] font-normal tracking-tight leading-[1.08]">
                          {downSlide.text}
                        </h2>
                      </div>
                    </section>
                  );
                })}

              {slide.kind === 'purple-hero' &&
                PURPLE_DOWNWARD_SLIDES.map((downSlide: DownwardPurpleSlide) => {
                  const isDownwardActive =
                    phase === 'presenting' &&
                    idx === activeIndex &&
                    verticalDepth === downSlide.row;
                  const isNearDownward =
                    activeIndex === idx &&
                    Math.abs(downSlide.row - verticalDepth) <= 1;
                  if (!isNearDownward) return null;

                  return (
                    <section
                      key={downSlide.id}
                      aria-label={`Blade Runner 2049 scene ${downSlide.row} of ${PURPLE_DOWNWARD_SLIDES.length}`}
                      aria-hidden={phase !== 'presenting' ? 'true' : undefined}
                      data-testid={`presentation-downward-${downSlide.row}`}
                      style={{
                        left: `${idx * 100}vw`,
                        top: `${downSlide.row * 100}vh`,
                        backgroundColor: 'transparent',
                        opacity: isDownwardActive ? 1 : 0.92,
                        transition: 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                      className="absolute w-screen h-screen overflow-hidden flex items-center justify-center"
                    >
                      <img
                        src={
                          cachedSlideUrls[downSlide.image.src] ??
                          inMemoryUrls[downSlide.image.src] ??
                          downSlide.image.src
                        }
                        alt={downSlide.image.alt}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="w-[95vw] h-[94vh] object-contain pointer-events-none select-none rounded-sm"
                      />
                    </section>
                  );
                })}
            </React.Fragment>
          );
        })}
      </div>

      {/* Top-center hover zone + bare borderless auto-hiding global volume slider (0%..200%, 100% center) */}
      <div
        data-testid="presentation-volume-zone"
        onMouseEnter={revealVolumeControl}
        onMouseMove={revealVolumeControl}
        onMouseLeave={() => {
          const activeEl = document.activeElement as HTMLElement | null;
          if (activeEl && volumeControlRef.current?.contains(activeEl)) {
            activeEl.blur();
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') {
            revealVolumeControl();
          }
        }}
        style={{ isolation: 'isolate', transform: 'translate3d(-50%, 0, 0)' }}
        className={`fixed top-0 left-1/2 z-[65] w-[min(90vw,280px)] h-14 flex items-start justify-center pt-4 ${
          phase === 'presenting' ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div
          ref={volumeControlRef}
          data-testid="presentation-volume-control"
          data-volume-control
          data-no-drag
          data-visible={isVolumeVisible ? 'true' : 'false'}
          onMouseEnter={revealVolumeControl}
          onMouseMove={revealVolumeControl}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          style={{
            backgroundColor: 'transparent',
            color: liveBackdropPalette.textHex,
            willChange: 'transform, opacity',
          }}
          className={`flex items-center justify-center select-none ${
            isVolumeVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <input
            type="range"
            tabIndex={isVolumeVisible ? 0 : -1}
            data-no-drag
            data-volume-control
            aria-label="Global presentation volume"
            min={0}
            max={200}
            step={1}
            value={volumePercent}
            onPointerDown={(e) => {
              e.stopPropagation();
              isSliderAdjustingRef.current = true;
              clearVolumeHideTimer();
              setIsVolumeVisible(true);
            }}
            onPointerUp={(e) => {
              isSliderAdjustingRef.current = false;
              scheduleVolumeAutoHide();
              e.currentTarget.blur();
            }}
            onPointerCancel={(e) => {
              isSliderAdjustingRef.current = false;
              scheduleVolumeAutoHide();
              e.currentTarget.blur();
            }}
            onFocus={revealVolumeControl}
            onBlur={() => {
              isSliderAdjustingRef.current = false;
              scheduleVolumeAutoHide();
            }}
            onChange={(e) => {
              handleGlobalVolumeChange(Number(e.target.value) / 100);
            }}
            style={
              {
                '--volume-ink': liveBackdropPalette.textHex,
                '--volume-track': liveBackdropPalette.borderHex,
                '--volume-pct': `${volumeTrackFillPct}%`,
                '--volume-shadow': isVideoActive
                  ? '0 1px 4px rgba(0, 0, 0, 0.9), 0 0 2px rgba(0, 0, 0, 0.85)'
                  : 'none',
              } as React.CSSProperties
            }
            className="presentation-volume-range w-44 sm:w-52"
          />
        </div>
      </div>

      {/* Slide 18 completion buttons (appear together 5s after final video ends) */}
      {activeIndex === FINAL_PRESENTATION_SLIDE_INDEX && showReturnButton && (
        <>
          <button
            type="button"
            data-no-drag
            data-testid="presentation-references-button"
            aria-expanded={showReferences}
            aria-controls="presentation-references-dialog"
            disabled={isReturningToAbyss}
            onClick={() => setShowReferences((prev) => !prev)}
            style={{
              backgroundColor: showReferences
                ? liveBackdropPalette.controlTextHex
                : liveBackdropPalette.controlBgHex,
              color: showReferences
                ? liveBackdropPalette.backgroundHex
                : liveBackdropPalette.controlTextHex,
              borderColor: liveBackdropPalette.controlTextHex,
            }}
            className="fixed bottom-6 left-6 sm:bottom-8 sm:left-10 z-50 min-h-[44px] px-5 py-2.5 border font-josefin-slab font-medium text-base sm:text-lg tracking-wide whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer animate-abyss-button-in disabled:opacity-60 focus-visible:outline focus-visible:outline-2"
          >
            references
          </button>

          <button
            type="button"
            data-no-drag
            data-testid="presentation-return-button"
            disabled={isReturningToAbyss}
            onClick={handleReturnToAbyssClick}
            style={{
              backgroundColor: liveBackdropPalette.controlBgHex,
              color: liveBackdropPalette.controlTextHex,
              borderColor: liveBackdropPalette.controlTextHex,
            }}
            className="fixed bottom-6 right-6 sm:bottom-8 sm:right-10 z-50 min-h-[44px] px-5 py-2.5 border font-josefin-slab font-medium text-base sm:text-lg tracking-wide whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer animate-abyss-button-in disabled:opacity-60 focus-visible:outline focus-visible:outline-2"
          >
            return to the abyss
          </button>
        </>
      )}

      {/* References overlay layered at z-[45] so both bottom buttons stay visible and clickable at z-50 */}
      {activeIndex === FINAL_PRESENTATION_SLIDE_INDEX && showReturnButton && showReferences && (
        <div
          id="presentation-references-dialog"
          role="dialog"
          aria-modal="false"
          aria-label="references"
          data-testid="presentation-references-dialog"
          data-no-drag
          onClick={() => setShowReferences(false)}
          className="fixed inset-0 z-[45] bg-black/88 flex items-center justify-center px-4 sm:px-8 pt-10 pb-24"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-full overflow-y-auto abyss-scroll border border-[#EAE6DF]/28 bg-[#050505]/95 text-[#EAE6DF] p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.85)] animate-abyss-button-in"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#EAE6DF]/20 pb-4 mb-5 sm:mb-6">
              <h2 className="font-redaction-35 text-2xl sm:text-4xl font-normal tracking-tight text-[#EAE6DF] m-0">
                {PRESENTATION_REFERENCES.header}
              </h2>
              <button
                type="button"
                data-no-drag
                onClick={() => setShowReferences(false)}
                aria-label="Close references"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center border border-[#EAE6DF]/28 bg-black text-[#EAE6DF]/85 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/85 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#EAE6DF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8">
              <div>
                <h3 className="font-josefin-slab font-semibold text-lg sm:text-xl text-[#EAE6DF] tracking-wide m-0 mb-2.5">
                  sources:
                </h3>
                <ul className="list-disc pl-5 m-0 flex flex-col gap-1.5 font-josefin-slab font-normal text-base sm:text-lg text-[#EAE6DF]/88 leading-snug">
                  {PRESENTATION_REFERENCES.sources.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-josefin-slab font-semibold text-lg sm:text-xl text-[#EAE6DF] tracking-wide m-0 mb-2.5">
                  music used:
                </h3>
                <ul className="list-disc pl-5 m-0 flex flex-col gap-1.5 font-josefin-slab font-normal text-base sm:text-lg text-[#EAE6DF]/88 leading-snug">
                  {PRESENTATION_REFERENCES.musicUsed.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {isReturningToAbyss && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[60] bg-black pointer-events-none animate-abyss-curtain-in"
        />
      )}

      {phase === 'presenting' && enlargedHonorableImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Enlarged ${enlargedHonorableImage.alt}`}
          data-testid="honorable-lightbox"
          data-no-drag
          style={{ touchAction: 'none' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            honorableSwipeStartXRef.current = e.clientX;
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            if (honorableSwipeStartXRef.current === null) return;
            const dx = e.clientX - honorableSwipeStartXRef.current;
            honorableSwipeStartXRef.current = null;
            if (Math.abs(dx) > 28) {
              suppressHonorableLightboxClickRef.current = performance.now() + 120;
              if (dx < 0) {
                goNextHonorable();
              } else {
                goPrevHonorable();
              }
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (performance.now() < suppressHonorableLightboxClickRef.current) return;
            closeHonorableLightbox();
          }}
          className="fixed inset-0 z-[75] bg-black flex items-center justify-center p-8 sm:p-14 select-none"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeHonorableLightbox();
            }}
            data-no-drag
            aria-label="Close enlarged honorable mention image"
            className="absolute top-5 right-5 sm:top-8 sm:right-8 z-10 p-2.5 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/85 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/85 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#EAE6DF]"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            key={`${enlargedHonorableImage.id}-${honorableSlideDirection ?? 'open'}`}
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col items-center justify-center max-w-[90vw] max-h-[88vh] cursor-grab active:cursor-grabbing ${
              honorableSlideDirection === 'next'
                ? 'animate-slide-from-right'
                : honorableSlideDirection === 'prev'
                  ? 'animate-slide-from-left'
                  : ''
            }`}
          >
            <img
              src={inMemoryUrls[enlargedHonorableImage.src] ?? enlargedHonorableImage.src}
              alt={`${enlargedHonorableImage.alt} (enlarged)`}
              referrerPolicy="no-referrer"
              draggable={false}
              className="rounded-sm max-w-[90vw] max-h-[80vh] w-auto h-auto object-contain border border-[#EAE6DF]/30 select-none pointer-events-none"
            />
            <p className="mt-3.5 mb-0 text-center font-josefin-slab font-medium text-xl sm:text-2xl text-[#EAE6DF]/95 tracking-wide select-none">
              {enlargedHonorableImage.title}
            </p>
          </div>
        </div>
      )}
        </div>
      )}

      {/* Dedicated Separate Loading Screen wrapped in an opaque black shield on top until all assets,
          slide effects, audio tracks, fonts, and video decoders are loaded & warmed in memory */}
      {phase === 'loading' && (
        <div
          role="region"
          aria-label="loading presentation"
          data-testid="presentation-loader"
          data-ready={loadState.isReady ? 'true' : 'false'}
          className="fixed inset-0 z-[80] w-screen h-screen bg-[#000000] select-none overflow-hidden"
        >
          <div
            className={`relative w-full h-full bg-[#010502] text-[#C8FFD4] flex flex-col items-center justify-center px-6 overflow-hidden ${
              isExitingLoader ? 'animate-matrix-exit pointer-events-none' : ''
            }`}
          >
            <div className="absolute inset-0 animate-matrix-veil-in">
              <MatrixRainCanvas />
            </div>

            <div className="relative z-10 w-full max-w-lg border border-[#00FF66]/45 bg-[#020A04]/95 p-6 sm:p-8 flex flex-col gap-6 shadow-[0_0_40px_rgba(0,255,102,0.16)] animate-matrix-card-in">
              <div className="flex items-baseline justify-between gap-4 border-b border-[#00FF66]/30 pb-4">
                <h2 className="font-redaction-35 text-2xl sm:text-4xl font-normal tracking-tight text-[#8BFFAF]">
                  a special presentation
                </h2>
                <span className="font-mono-abyss text-xs sm:text-sm tabular-nums text-[#00FF66] shrink-0">
                  {loadState.progressPercent}%
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                <div className="w-full h-2 border border-[#00FF66]/40 bg-[#00290F] overflow-hidden">
                  <div
                    style={{ width: `${loadState.progressPercent}%` }}
                    className="h-full bg-[#00FF66] transition-[width] duration-200 ease-out"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 text-xs sm:text-sm font-mono-abyss tabular-nums text-[#96F5AC]">
                  <span>
                    {loadState.error
                      ? loadState.error
                      : loadState.isReady
                        ? 'construct loaded into memory'
                        : blobsDownloaded
                          ? 'preparing effects & memory…'
                          : 'loading construct into memory…'}
                  </span>
                  <span className="shrink-0 text-[#00FF66]">
                    {loadState.completedCount}/{loadState.totalCount} · {loadedMb}/{totalMb}mb
                  </span>
                </div>
              </div>

              {loadState.error ? (
                <button
                  type="button"
                  data-no-drag
                  onClick={() => setLoadAttempt((n) => n + 1)}
                  className="self-start min-h-[44px] px-6 py-2.5 border border-[#FF4258] bg-[#FF4258] text-[#050102] font-mono-abyss font-medium text-sm sm:text-base tracking-wide whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  retry loading
                </button>
              ) : loadState.isReady ? (
                <button
                  type="button"
                  data-no-drag
                  disabled={isExitingLoader}
                  onClick={handleContinueToPresentation}
                  className="self-start min-h-[48px] px-7 py-3 border border-[#00FF66] bg-[#00FF66] text-[#021206] font-mono-abyss font-medium text-base sm:text-lg tracking-wide whitespace-nowrap shrink-0 hover:bg-[#52FF94] transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  continue to presentation
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
