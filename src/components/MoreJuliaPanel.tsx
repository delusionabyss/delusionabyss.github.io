import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { MORE_JULIA_IMAGES } from '../data/abyssContent';
import { soundEngine } from '../utils/soundEngine';

interface MoreJuliaPanelProps {
  onReturn: () => void;
}

export const MoreJuliaPanel: React.FC<MoreJuliaPanelProps> = ({ onReturn }) => {
  const [enlargedIndex, setEnlargedIndex] = useState<number | null>(null);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const suppressLightboxClickRef = useRef<number>(0);

  const total = MORE_JULIA_IMAGES.length;
  const enlargedImage = enlargedIndex !== null ? MORE_JULIA_IMAGES[enlargedIndex] : null;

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
      aria-label="more Julia"
      data-no-drag
      className="fixed inset-0 z-50 w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-5 py-6 sm:px-8 sm:py-8 md:px-10 md:py-8 phone-landscape:!px-6 phone-landscape:!py-3">
        <div className="min-[1025px]:mt-1 shrink-0">
          <h2 className="font-redaction-35 text-3xl md:text-5xl phone-landscape:!text-2xl tracking-tight text-[#EAE6DF] font-normal">
            more Julia
          </h2>
        </div>

        <div className="my-auto flex-1 min-h-0 flex items-center justify-center py-2.5 phone-landscape:!py-1.5 w-full overflow-hidden">
          <div className="flex flex-wrap items-center justify-center content-center gap-2 sm:gap-3 phone-landscape:!gap-1.5 w-full max-w-[944px] h-full">
            {MORE_JULIA_IMAGES.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSlideDirection(null);
                  setEnlargedIndex(idx);
                }}
                data-no-drag
                aria-label={`Enlarge ${item.alt} (${idx + 1})`}
                className="group cursor-zoom-in rounded-sm overflow-hidden border border-[#EAE6DF]/25 bg-[#070706] p-0.5 sm:p-1 phone-landscape:!p-0.5 hover:border-[#EAE6DF]/80 transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF] flex items-center justify-center shrink-0"
              >
                <img
                  src={item.src}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="rounded-sm max-h-[12.8vh] max-w-[18vw] sm:max-h-[15.5vh] sm:max-w-[16vw] md:max-h-[144px] md:max-w-[126px] min-[1025px]:!max-h-[min(156px,20vh)] min-[1025px]:!max-w-[126px] phone-landscape:!max-h-[27vh] phone-landscape:!max-w-[9.8vw] w-auto object-contain pointer-events-none select-none"
                />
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

      {enlargedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Enlarged ${enlargedImage.alt}`}
          data-no-drag
          style={{ touchAction: 'none' }}
          onPointerDown={handleLightboxPointerDown}
          onPointerUp={handleLightboxPointerUp}
          onClick={() => {
            if (performance.now() < suppressLightboxClickRef.current) return;
            setEnlargedIndex(null);
            setSlideDirection(null);
          }}
          className="fixed inset-0 z-[60] bg-black flex items-center justify-center p-8 sm:p-14"
        >
          <button
            type="button"
            onClick={() => {
              setEnlargedIndex(null);
              setSlideDirection(null);
            }}
            data-no-drag
            aria-label="Close enlarged Julia image"
            className="absolute top-5 right-5 sm:top-8 sm:right-8 z-10 p-2.5 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/80 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/80 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            key={`${enlargedImage.id}-${slideDirection ?? 'open'}`}
            onClick={(e) => e.stopPropagation()}
            className={`flex items-center justify-center max-w-[90vw] max-h-[88vh] cursor-grab active:cursor-grabbing ${
              slideDirection === 'next'
                ? 'animate-slide-from-right'
                : slideDirection === 'prev'
                ? 'animate-slide-from-left'
                : ''
            }`}
          >
            <img
              src={enlargedImage.src}
              alt={`${enlargedImage.alt} (enlarged)`}
              referrerPolicy="no-referrer"
              draggable={false}
              className="rounded-sm max-w-[90vw] max-h-[88vh] w-auto h-auto object-contain border border-[#EAE6DF]/30 select-none pointer-events-none"
            />
          </div>
        </div>
      )}
    </section>
  );
};
