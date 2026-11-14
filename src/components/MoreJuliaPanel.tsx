import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { JuliaGalleryItem, MORE_JULIA_IMAGES } from '../data/abyssContent';

interface MoreJuliaPanelProps {
  onReturn: () => void;
}

export const MoreJuliaPanel: React.FC<MoreJuliaPanelProps> = ({ onReturn }) => {
  const [enlargedImage, setEnlargedImage] = useState<JuliaGalleryItem | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (enlargedImage) {
          setEnlargedImage(null);
        } else {
          onReturn();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enlargedImage, onReturn]);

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
                onClick={() => setEnlargedImage(item)}
                data-no-drag
                aria-label={`Enlarge ${item.alt} (${idx + 1})`}
                className="group cursor-zoom-in border border-[#EAE6DF]/25 bg-[#070706] p-0.5 sm:p-1 phone-landscape:!p-0.5 hover:border-[#EAE6DF]/80 transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF] flex items-center justify-center shrink-0"
              >
                <img
                  src={item.src}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="max-h-[14vh] max-w-[18vw] sm:max-h-[16vh] sm:max-w-[16vw] md:max-h-[148px] md:max-w-[126px] min-[1025px]:!max-h-[min(156px,20vh)] min-[1025px]:!max-w-[126px] phone-landscape:!max-h-[27vh] phone-landscape:!max-w-[9.8vw] w-auto object-contain pointer-events-none select-none"
                />
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-center shrink-0">
          <button
            type="button"
            onClick={onReturn}
            data-no-drag
            className="px-4 py-1.5 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/85 font-josefin-slab text-sm sm:text-base tracking-wide hover:text-[#EAE6DF] hover:border-[#EAE6DF]/75 hover:bg-[#EAE6DF]/[0.05] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            return to the abyss
          </button>
        </div>
      </div>

      {enlargedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Enlarged ${enlargedImage.alt}`}
          data-no-drag
          onClick={() => setEnlargedImage(null)}
          className="fixed inset-0 z-[60] bg-black flex items-center justify-center p-6 sm:p-10"
        >
          <button
            type="button"
            onClick={() => setEnlargedImage(null)}
            data-no-drag
            aria-label="Close enlarged Julia image"
            className="absolute top-6 right-6 sm:top-8 sm:right-8 p-2.5 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/80 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/80 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-center max-w-[90vw] max-h-[85vh]"
          >
            <img
              src={enlargedImage.src}
              alt={`${enlargedImage.alt} (enlarged)`}
              referrerPolicy="no-referrer"
              draggable={false}
              className="max-w-[90vw] max-h-[85vh] w-auto h-auto object-contain border border-[#EAE6DF]/30 select-none"
            />
          </div>
        </div>
      )}
    </section>
  );
};
