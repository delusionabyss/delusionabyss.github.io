import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface NorthGamePanelProps {
  onModalOpenChange?: (isOpen: boolean) => void;
}

export const NorthGamePanel: React.FC<NorthGamePanelProps> = ({ onModalOpenChange }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [isImageEnlarged, setIsImageEnlarged] = useState(false);

  useEffect(() => {
    onModalOpenChange?.(isImageEnlarged);
  }, [isImageEnlarged, onModalOpenChange]);

  useEffect(() => {
    if (!isImageEnlarged) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsImageEnlarged(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isImageEnlarged]);

  return (
    <section
      aria-label="Miss Green's Sweet Love Story"
      className="relative w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-8 py-10 md:px-20 md:py-14 phone-landscape:px-6 phone-landscape:py-3 phone-landscape:gap-1.5">
        <div className="min-[1025px]:mt-4">
          <h2 className="font-redaction-35 text-3xl md:text-5xl phone-landscape:text-2xl tracking-tight text-[#EAE6DF] font-normal">
            Miss Green&apos;s Sweet Love Story
          </h2>
        </div>

        <div className="my-auto flex flex-col items-start justify-center gap-5 phone-landscape:gap-2 w-full">
          <p className="font-josefin-slab font-light text-2xl sm:text-[1.7rem] md:text-[1.9rem] phone-landscape:text-base phone-landscape:leading-snug text-[#EAE6DF]/90 leading-[1.55] tracking-wide text-left max-w-4xl">
            a visual novel/dating sim starring the green m&amp;m. currently work in progress. development is slowly moving forward and will release when it&apos;s ready.
          </p>

          <figure className="self-center -translate-x-2 sm:-translate-x-4 md:-translate-x-5 phone-landscape:-translate-x-2 flex flex-col items-center gap-2 phone-landscape:gap-1 mt-1 phone-landscape:mt-0">
            {!imgFailed ? (
              <button
                type="button"
                onClick={() => setIsImageEnlarged(true)}
                data-no-drag
                aria-label="Enlarge Miss Green's Sweet Love Story illustration"
                className="group cursor-zoom-in rounded-sm bg-white p-1.5 phone-landscape:p-1 border border-[#EAE6DF]/25 hover:border-[#EAE6DF]/80 transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
              >
                <img
                  src="./assets/aistudio/image_1462baf1.png"
                  alt="Miss Green's Sweet Love Story illustration by Misaki Erica"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  draggable={false}
                  className="max-h-[24vh] min-[1025px]:max-h-[205px] phone-landscape:max-h-[26vh] w-auto max-w-full object-contain pointer-events-none select-none"
                />
              </button>
            ) : (
              <div className="w-64 h-40 bg-[#080807] border border-[#EAE6DF]/20 flex items-center justify-center px-4 text-center">
                <span className="font-josefin-slab text-xl text-[#EAE6DF]/60">
                  Miss Green&apos;s Sweet Love Story
                </span>
              </div>
            )}
            <figcaption className="font-josefin-slab italic font-light text-base sm:text-lg phone-landscape:text-xs text-[#EAE6DF]/85 leading-relaxed phone-landscape:leading-tight tracking-wide text-center">
              by Misaki Erica, our lead artist and art director
            </figcaption>
          </figure>
        </div>

        <div className="self-start text-left">
          <p className="font-josefin-slab font-bold text-sm sm:text-base phone-landscape:text-xs text-[#EAE6DF]/80 leading-relaxed phone-landscape:leading-tight tracking-wide">
            disclaimer: M&amp;M is a trademark of Mars, etc.
          </p>
        </div>
      </div>

      {isImageEnlarged && !imgFailed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged Miss Green's Sweet Love Story illustration"
          data-no-drag
          onClick={() => setIsImageEnlarged(false)}
          className="absolute inset-0 z-40 bg-black flex flex-col items-center justify-center p-6 sm:p-10"
        >
          <button
            type="button"
            onClick={() => setIsImageEnlarged(false)}
            data-no-drag
            aria-label="Close enlarged illustration"
            className="absolute top-6 right-6 sm:top-8 sm:right-8 p-2.5 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/80 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/80 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-4 max-w-[92vw] max-h-[86vh]"
          >
            <img
              src="./assets/aistudio/image_1462baf1.png"
              alt="Miss Green's Sweet Love Story illustration by Misaki Erica (enlarged)"
              referrerPolicy="no-referrer"
              draggable={false}
              className="max-w-[90vw] max-h-[76vh] w-auto h-auto object-contain bg-white p-2 sm:p-3 border border-[#EAE6DF]/30 select-none"
            />
            <p className="font-josefin-slab italic font-light text-base sm:text-lg text-[#EAE6DF]/85 text-center tracking-wide">
              by Misaki Erica, our lead artist and art director
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
