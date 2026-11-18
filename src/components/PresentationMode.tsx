import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  PRESENTATION_MUSIC_BY_THEME,
  PRESENTATION_SLIDES,
  PRESENTATION_VIDEO_URLS,
  PresentationSlide,
  PresentationVideoSlide,
} from '../data/presentationContent';
import {
  END_RETURN_DELAY_MS,
  FINAL_PRESENTATION_SLIDE_INDEX,
  PresentationPalette,
  TOTAL_PRESENTATION_SLIDES,
  clampPresentationSlideIndex,
  getPaletteForSlideIndex,
  getThemeForSlideIndex,
  shouldMountSlideInWindow,
  shouldPlayPresentationMusic,
  shouldShowPresentationArrows,
} from '../utils/presentationLogic';
import {
  PresentationAssetDescriptor,
  preloadPresentationAssets,
} from '../utils/presentationAssetLoader';
import { presentationMusic } from '../utils/presentationAudio';
import { soundEngine } from '../utils/soundEngine';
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
  palette: PresentationPalette;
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

const VideoSlideFrame: React.FC<VideoSlideFrameProps> = ({
  slide,
  resolvedVideoSrc,
  resolvedSubtitleSrc,
  isActive,
  palette,
  onFinalVideoEnded,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState<boolean>(false);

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
        video.muted = false;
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
  }, [isActive]);

  // Release video decoder memory immediately upon virtualization unmount
  useEffect(() => {
    const video = videoRef.current;
    return () => {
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
    <div className="relative w-screen h-screen bg-black overflow-hidden flex items-center justify-center">
      {!videoReady && (
        <div
          className="absolute inset-0 flex items-center justify-center font-josefin-slab text-base tracking-wide pointer-events-none"
          style={{ color: palette.backgroundHex }}
        >
          preparing film {slide.slideNumber}…
        </div>
      )}

      <video
        ref={videoRef}
        src={resolvedVideoSrc}
        preload="auto"
        playsInline
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback nofullscreen"
        onLoadedData={() => setVideoReady(true)}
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
};

function buildAssetManifest(): PresentationAssetDescriptor[] {
  const descriptors: PresentationAssetDescriptor[] = [];

  for (const videoUrl of PRESENTATION_VIDEO_URLS) {
    descriptors.push({
      key: videoUrl,
      url: videoUrl,
      mimeType: 'video/mp4',
    });
  }

  for (const slide of PRESENTATION_SLIDES) {
    if (slide.kind === 'video' && slide.subtitleSrc) {
      descriptors.push({
        key: slide.subtitleSrc,
        url: slide.subtitleSrc,
        mimeType: 'text/vtt',
        isSubtitle: true,
      });
    }
  }

  for (const track of Object.values(PRESENTATION_MUSIC_BY_THEME)) {
    if (track.mp3Src) {
      descriptors.push({
        key: track.mp3Src,
        url: track.mp3Src,
        mimeType: 'audio/mpeg',
      });
    }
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
  const objectUrlsRef = useRef<string[]>([]);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [showReturnButton, setShowReturnButton] = useState<boolean>(false);
  const [dragOffsetPx, setDragOffsetPx] = useState<number>(0);
  const [isExitingLoader, setIsExitingLoader] = useState<boolean>(false);
  const [isReturningToAbyss, setIsReturningToAbyss] = useState<boolean>(false);

  const endTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const wheelCooldownRef = useRef<number>(0);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    dx: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    dx: 0,
  });

  const revokeAllObjectUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
    }
    objectUrlsRef.current = [];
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

  // Mute main website audio immediately on entry and restore + free memory on exit
  useEffect(() => {
    soundEngine.setExternalMute(true);
    return () => {
      clearEndTimer();
      clearTransitionTimer();
      presentationMusic.dispose();
      revokeAllObjectUrls();
      soundEngine.setExternalMute(false);
    };
  }, [clearEndTimer, clearTransitionTimer, revokeAllObjectUrls]);

  // Separate preloading screen: stream every presentation asset fully into RAM Blobs/Object URLs
  // using 6 MiB HTTP Range slices so files > 32 MiB (e.g. 9_eeaa2442.mp4) load cleanly behind proxies.
  useEffect(() => {
    if (phase !== 'loading') return;

    const manifest = buildAssetManifest();
    const controller = new AbortController();

    setLoadState({
      progressPercent: 0,
      completedCount: 0,
      totalCount: manifest.length,
      loadedBytes: 0,
      totalBytes: 0,
      isReady: false,
      error: null,
    });

    preloadPresentationAssets(manifest, controller.signal, (progress) => {
      if (controller.signal.aborted) return;
      setLoadState({
        ...progress,
        error: null,
      });
    })
      .then(({ urlMap, createdUrls }) => {
        if (controller.signal.aborted) {
          for (const url of createdUrls) URL.revokeObjectURL(url);
          return;
        }
        revokeAllObjectUrls();
        objectUrlsRef.current = createdUrls;
        setInMemoryUrls(urlMap);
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

  // Reset the post-Slide-12 return button if leaving Slide 12 or returning to it
  useEffect(() => {
    clearEndTimer();
    setShowReturnButton(false);
  }, [activeIndex, clearEndTimer]);

  const goToSlide = useCallback((nextIndex: number) => {
    const clamped = clampPresentationSlideIndex(nextIndex);
    setActiveIndex(clamped);
  }, []);

  const stepSlide = useCallback((delta: number) => {
    setActiveIndex((prev) => clampPresentationSlideIndex(prev + delta));
  }, []);

  const handleSlide12Ended = useCallback(() => {
    clearEndTimer();
    endTimerRef.current = window.setTimeout(() => {
      setShowReturnButton(true);
    }, END_RETURN_DELAY_MS);
  }, [clearEndTimer]);

  const handleContinueToPresentation = useCallback(() => {
    if (isExitingLoader || !loadState.isReady) return;
    setIsExitingLoader(true);
    clearTransitionTimer();
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      setActiveIndex(0);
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
      presentationMusic.dispose();
      revokeAllObjectUrls();
      soundEngine.setExternalMute(false);
      onReturnToAbyss();
    }, 420);
  }, [clearEndTimer, clearTransitionTimer, isReturningToAbyss, onReturnToAbyss, revokeAllObjectUrls]);

  // Keyboard navigation (ArrowLeft / ArrowRight) active only once presenting
  useEffect(() => {
    if (phase !== 'presenting') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSlide(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSlide(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, stepSlide]);

  // Pointer drag / horizontal slide gesture matching the main site's sliding feel
  useEffect(() => {
    if (phase !== 'presenting') return;

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      if (dragRef.current.pointerId !== null && e.pointerId !== dragRef.current.pointerId) return;
      const dx = e.clientX - dragRef.current.startX;
      dragRef.current.dx = dx;
      setDragOffsetPx(dx * 0.45);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      if (dragRef.current.pointerId !== null && e.pointerId !== dragRef.current.pointerId) return;

      const dx = dragRef.current.dx;
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.dx = 0;
      setDragOffsetPx(0);

      if (Math.abs(dx) >= 24) {
        stepSlide(dx < 0 ? 1 : -1);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [phase, stepSlide]);

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'presenting') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, [data-no-drag]')) return;

    if (shouldPlayPresentationMusic(activeIndex)) {
      presentationMusic.playTheme(getThemeForSlideIndex(activeIndex), inMemoryUrls);
    }

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      dx: 0,
    };
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (phase !== 'presenting') return;
    const now = performance.now();
    if (now - wheelCooldownRef.current < 480) return;

    const primaryDelta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primaryDelta) > 22) {
      wheelCooldownRef.current = now;
      stepSlide(primaryDelta > 0 ? 1 : -1);
    }
  };

  // Dedicated Separate Loading Screen before presentation begins
  if (phase === 'loading') {
    const loadedMb = (loadState.loadedBytes / (1024 * 1024)).toFixed(1);
    const totalMb =
      loadState.totalBytes > 0
        ? (loadState.totalBytes / (1024 * 1024)).toFixed(1)
        : '—';

    return (
      <div
        role="region"
        aria-label="loading presentation"
        data-testid="presentation-loader"
        data-ready={loadState.isReady ? 'true' : 'false'}
        className={`fixed inset-0 z-50 w-screen h-screen bg-[#010502] text-[#C8FFD4] flex flex-col items-center justify-center px-6 select-none overflow-hidden ${
          isExitingLoader ? 'animate-matrix-exit pointer-events-none' : 'animate-matrix-veil-in'
        }`}
      >
        <MatrixRainCanvas />

        <div className="relative z-10 w-full max-w-lg border border-[#00FF66]/45 bg-[#020A04]/90 backdrop-blur-sm p-6 sm:p-8 flex flex-col gap-6 shadow-[0_0_40px_rgba(0,255,102,0.16)] animate-matrix-card-in">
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
    );
  }

  const activePalette = getPaletteForSlideIndex(activeIndex);
  const showArrows = shouldShowPresentationArrows(activeIndex);
  const canGoPrev = showArrows && activeIndex > 0;
  const canGoNext = showArrows && activeIndex < FINAL_PRESENTATION_SLIDE_INDEX;

  return (
    <div
      role="region"
      aria-label="a special presentation"
      data-testid="presentation-mode"
      data-active-slide={activeIndex + 1}
      data-section-theme={activePalette.theme}
      onPointerDown={handleContainerPointerDown}
      onWheel={handleWheel}
      style={{
        backgroundColor: activePalette.backgroundHex,
        color: activePalette.textHex,
      }}
      className="fixed inset-0 z-50 w-screen h-screen overflow-hidden select-none cursor-grab active:cursor-grabbing transition-colors duration-500 animate-presentation-enter"
    >
      {/* Virtualized 12-panel horizontal track */}
      <div
        style={{
          width: `${TOTAL_PRESENTATION_SLIDES * 100}vw`,
          transform: `translate3d(calc(${-activeIndex * 100}vw + ${dragOffsetPx}px), 0, 0)`,
          transition: dragRef.current.active
            ? 'none'
            : 'transform 560ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="relative h-full will-change-transform"
      >
        {PRESENTATION_SLIDES.map((slide: PresentationSlide, idx: number) => {
          if (!shouldMountSlideInWindow(idx, activeIndex, 1)) {
            return null;
          }
          const slidePalette = getPaletteForSlideIndex(idx);

          return (
            <section
              key={slide.slideNumber}
              aria-label={`Presentation slide ${slide.slideNumber} of ${TOTAL_PRESENTATION_SLIDES}`}
              data-testid={`presentation-slide-${slide.slideNumber}`}
              style={{
                left: `${idx * 100}vw`,
                backgroundColor: slidePalette.backgroundHex,
                color: slidePalette.textHex,
              }}
              className="absolute top-0 w-screen h-screen overflow-hidden flex items-center justify-center"
            >
              {slide.kind === 'text' ? (
                <>
                  <SlideAtmosphereCanvas
                    theme={slidePalette.theme}
                    isActive={idx === activeIndex}
                  />
                  <article className="relative z-10 w-full max-w-2xl px-7 sm:px-20 md:px-24 pt-10 pb-24 sm:py-12 flex flex-col gap-6 text-left">
                    <header
                      className="flex items-baseline justify-between gap-4 border-b pb-4"
                      style={{ borderColor: slidePalette.borderHex }}
                    >
                      <h2 className="font-redaction-35 text-2xl sm:text-4xl font-normal tracking-tight leading-tight">
                        {slide.title}
                      </h2>
                      <span
                        className="font-mono-abyss font-medium text-xs sm:text-sm shrink-0"
                        style={{ color: slidePalette.mutedTextHex }}
                      >
                        {String(slide.slideNumber).padStart(2, '0')} / {TOTAL_PRESENTATION_SLIDES}
                      </span>
                    </header>

                    <div className="flex flex-col gap-5 font-josefin-slab font-medium text-lg sm:text-[1.38rem] leading-[1.62] tracking-[0.01em]">
                      {slide.paragraphs.map((paragraph, pIdx) => (
                        <p key={pIdx} className="m-0">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </article>
                </>
              ) : (
                <VideoSlideFrame
                  slide={slide}
                  resolvedVideoSrc={inMemoryUrls[slide.videoSrc] ?? slide.videoSrc}
                  resolvedSubtitleSrc={
                    slide.subtitleSrc ? (inMemoryUrls[slide.subtitleSrc] ?? slide.subtitleSrc) : undefined
                  }
                  isActive={idx === activeIndex}
                  palette={slidePalette}
                  onFinalVideoEnded={
                    idx === FINAL_PRESENTATION_SLIDE_INDEX ? handleSlide12Ended : undefined
                  }
                />
              )}
            </section>
          );
        })}
      </div>

      {/* Presentation-only Left / Right arrow controls */}
      {canGoPrev && (
        <button
          type="button"
          data-no-drag
          aria-label="Previous slide"
          onClick={() => goToSlide(activeIndex - 1)}
          style={{
            backgroundColor: activePalette.controlBgHex,
            color: activePalette.controlTextHex,
            borderColor: activePalette.controlTextHex,
          }}
          className="fixed left-4 sm:left-6 bottom-6 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-50 w-11 h-11 sm:w-12 sm:h-12 border flex items-center justify-center backdrop-blur-sm hover:scale-105 transition-transform cursor-pointer focus-visible:outline focus-visible:outline-2"
        >
          <ChevronLeft className="w-6 h-6" aria-hidden="true" />
        </button>
      )}

      {canGoNext && (
        <button
          type="button"
          data-no-drag
          aria-label="Next slide"
          onClick={() => goToSlide(activeIndex + 1)}
          style={{
            backgroundColor: activePalette.controlBgHex,
            color: activePalette.controlTextHex,
            borderColor: activePalette.controlTextHex,
          }}
          className="fixed right-4 sm:right-6 bottom-6 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-50 w-11 h-11 sm:w-12 sm:h-12 border flex items-center justify-center backdrop-blur-sm hover:scale-105 transition-transform cursor-pointer focus-visible:outline focus-visible:outline-2"
        >
          <ChevronRight className="w-6 h-6" aria-hidden="true" />
        </button>
      )}

      {/* Slide 12 completion return button (appears 5s after video ends) */}
      {activeIndex === FINAL_PRESENTATION_SLIDE_INDEX && showReturnButton && (
        <button
          type="button"
          data-no-drag
          disabled={isReturningToAbyss}
          onClick={handleReturnToAbyssClick}
          style={{
            backgroundColor: activePalette.controlBgHex,
            color: activePalette.controlTextHex,
            borderColor: activePalette.controlTextHex,
          }}
          className="fixed bottom-6 right-6 sm:bottom-8 sm:right-10 z-50 min-h-[44px] px-5 py-2.5 border font-josefin-slab font-medium text-base sm:text-lg tracking-wide whitespace-nowrap shrink-0 backdrop-blur-sm hover:opacity-90 transition-opacity cursor-pointer animate-abyss-button-in disabled:opacity-60 focus-visible:outline focus-visible:outline-2"
        >
          return to the abyss
        </button>
      )}

      {isReturningToAbyss && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[60] bg-black pointer-events-none animate-abyss-curtain-in"
        />
      )}
    </div>
  );
};
