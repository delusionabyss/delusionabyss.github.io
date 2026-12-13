import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, X } from 'lucide-react';
import { JULIA_RENDERS_ITEMS } from '../data/abyssContent';
import { soundEngine } from '../utils/soundEngine';

interface JuliaRendersPanelProps {
  onReturn: () => void;
}

export const JuliaRendersPanel: React.FC<JuliaRendersPanelProps> = ({ onReturn }) => {
  const [enlargedIndex, setEnlargedIndex] = useState<number | null>(null);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const suppressLightboxClickRef = useRef<number>(0);

  const total = JULIA_RENDERS_ITEMS.length;
  const enlargedItem = enlargedIndex !== null ? JULIA_RENDERS_ITEMS[enlargedIndex] : null;

  const goPrev = useCallback(() => {
    setSlideDirection('prev');
    setEnlargedIndex((prev) => (prev === null ? null : (prev - 1 + total) % total));
  }, [total]);

  const goNext = useCallback(() => {
    setSlideDirection('next');
    setEnlargedIndex((prev) => (prev === null ? null : (prev + 1) % total));
  }, [total]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (enlargedIndex !== null) {
          setEnlargedIndex(null);
          setSlideDirection(null);
        } else {
          onReturn();
        }
      } else if (enlargedIndex !== null && e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (enlargedIndex !== null && e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enlargedIndex, goNext, goPrev, onReturn]);

  const handleLightboxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button, video')) return;
    swipeStartXRef.current = e.clientX;
  };

  const handleLightboxPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null) return;
    const dx = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (Math.abs(dx) > 28) {
      suppressLightboxClickRef.current = performance.now() + 120;
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Julia renders"
      data-no-drag
      className="fixed inset-0 z-50 w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-5 py-6 sm:px-8 sm:py-8 md:px-10 md:py-8 phone-landscape:!px-6 phone-landscape:!py-3">
        <div className="min-[1025px]:mt-1 shrink-0">
          <h2 className="font-redaction-35 text-3xl md:text-5xl phone-landscape:!text-2xl tracking-tight text-[#EAE6DF] font-normal">
            Julia renders
          </h2>
        </div>

        <div className="my-auto flex-1 min-h-0 flex items-center justify-center py-3 phone-landscape:!py-1.5 w-full overflow-hidden">
          <div
            data-testid="julia-renders-grid"
            className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4 phone-landscape:!grid-cols-3 phone-landscape:!gap-2 w-full max-w-[900px] items-center justify-items-center"
          >
            {JULIA_RENDERS_ITEMS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playPop();
                  setSlideDirection(null);
                  setEnlargedIndex(idx);
                }}
                data-no-drag
                aria-label={`Open ${item.alt} (${idx + 1})`}
                className="group relative w-full h-[18vh] sm:h-[22vh] md:h-[210px] min-[1025px]:!h-[min(220px,26vh)] phone-landscape:!h-[28vh] cursor-zoom-in rounded-sm overflow-hidden border border-[#EAE6DF]/25 bg-[#070706] p-1 sm:p-1.5 hover:border-[#EAE6DF]/80 transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF] flex items-center justify-center"
              >
                {item.kind === 'video' ? (
                  <>
                    <video
                      src={`${item.src}#t=0.1`}
                      preload="metadata"
                      muted
                      playsInline
                      aria-hidden="true"
                      className="rounded-sm max-h-full max-w-full w-auto h-auto object-contain pointer-events-none select-none"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/15 transition-colors pointer-events-none">
                      <span className="p-2.5 sm:p-3 border border-[#EAE6DF]/60 bg-black/80 text-[#EAE6DF] group-hover:border-[#EAE6DF] group-hover:scale-105 transition-all">
                        <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                      </span>
                    </span>
                  </>
                ) : (
                  <img
                    src={item.src}
                    alt={item.alt}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="rounded-sm max-h-full max-w-full w-auto h-auto object-contain pointer-events-none select-none"
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-center shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onReturn();
            }}
            data-no-drag
            className="px-4 py-1.5 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/85 font-josefin-slab text-sm sm:text-base tracking-wide hover:text-[#EAE6DF] hover:border-[#EAE6DF]/75 hover:bg-[#EAE6DF]/[0.05] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            return to Julia
          </button>
        </div>
      </div>

      {enlargedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Enlarged ${enlargedItem.alt}`}
          data-no-drag
          style={{ touchAction: 'none' }}
          onPointerDown={handleLightboxPointerDown}
          onPointerUp={handleLightboxPointerUp}
          onClick={() => {
            if (performance.now() < suppressLightboxClickRef.current) return;
            setEnlargedIndex(null);
            setSlideDirection(null);
          }}
          className="fixed inset-0 z-[60] bg-black flex items-center justify-center p-6 sm:p-14"
        >
          <button
            type="button"
            onClick={() => {
              setEnlargedIndex(null);
              setSlideDirection(null);
            }}
            data-no-drag
            aria-label="Close enlarged Julia render"
            className="absolute top-5 right-5 sm:top-8 sm:right-8 z-10 p-2.5 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/80 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/80 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            key={`${enlargedItem.id}-${slideDirection ?? 'open'}`}
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col items-center justify-center gap-3 sm:gap-4 max-w-[90vw] max-h-[88vh] ${
              enlargedItem.kind === 'image' ? 'cursor-grab active:cursor-grabbing' : ''
            } ${
              slideDirection === 'next'
                ? 'animate-slide-from-right'
                : slideDirection === 'prev'
                ? 'animate-slide-from-left'
                : ''
            }`}
          >
            {enlargedItem.kind === 'video' ? (
              <video
                src={enlargedItem.src}
                controls
                autoPlay
                playsInline
                data-testid="julia-render-video"
                aria-label={enlargedItem.alt}
                className="rounded-sm max-w-[90vw] max-h-[84vh] w-auto h-auto object-contain border border-[#EAE6DF]/30 bg-black"
              />
            ) : (
              <img
                src={enlargedItem.src}
                alt={`${enlargedItem.alt} (enlarged)`}
                referrerPolicy="no-referrer"
                draggable={false}
                className={`rounded-sm max-w-[90vw] w-auto h-auto object-contain border border-[#EAE6DF]/30 select-none pointer-events-none ${
                  enlargedItem.attribution ? 'max-h-[74vh]' : 'max-h-[86vh]'
                }`}
              />
            )}

            {enlargedItem.attribution && (
              <p
                data-testid="julia-render-attribution"
                className="m-0 max-w-3xl text-center font-josefin-slab font-light text-sm sm:text-base text-[#EAE6DF]/85 leading-relaxed select-text"
              >
                {enlargedItem.attribution.prefix}
                <a
                  href={enlargedItem.attribution.modelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-no-drag
                  className="underline underline-offset-4 decoration-[#EAE6DF]/70 hover:text-white hover:decoration-white transition-colors"
                >
                  {enlargedItem.attribution.modelUrl}
                </a>
                {enlargedItem.attribution.middle}
                <a
                  href={enlargedItem.attribution.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-no-drag
                  className="underline underline-offset-4 decoration-[#EAE6DF]/70 hover:text-white hover:decoration-white transition-colors"
                >
                  {enlargedItem.attribution.licenseUrl}
                </a>
                {enlargedItem.attribution.suffix}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
