import React, { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';

interface WestCreativePanelProps {
  onNavigateToLatestBlog: () => void;
  onOpenMoreJulia: () => void;
  onModalOpenChange?: (isOpen: boolean) => void;
}

type CreativeModal = 'julia' | 'presentation' | null;

const TOMCAT_PLAYLIST_URL =
  'https://www.youtube.com/playlist?list=PLok698dKQ_Hj10eKx73qPJRktkB1r8SN5';

const UNIFORM_BUTTON_CLASS =
  'group w-full sm:w-[344px] h-[100px] border border-[#EAE6DF]/25 bg-[#070706] p-3 px-4 text-left flex items-center gap-3.5 hover:border-[#EAE6DF]/70 hover:bg-[#EAE6DF]/[0.04] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]';

export const WestCreativePanel: React.FC<WestCreativePanelProps> = ({
  onNavigateToLatestBlog,
  onOpenMoreJulia,
  onModalOpenChange,
}) => {
  const [activeModal, setActiveModal] = useState<CreativeModal>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [fullImgFailed, setFullImgFailed] = useState(false);

  useEffect(() => {
    onModalOpenChange?.(activeModal !== null);
  }, [activeModal, onModalOpenChange]);

  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setActiveModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  return (
    <section
      aria-label="creative endeavors"
      className="relative w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-8 py-10 md:px-20 md:py-14">
        <div className="min-[1025px]:mt-4">
          <h2 className="font-redaction-35 text-3xl md:text-5xl tracking-tight text-[#EAE6DF] font-normal">
            creative endeavors
          </h2>
        </div>

        {/* Centered uniform-size button cluster: Julia, blog posts / to the right, and a special presentation */}
        <div className="my-auto self-center mx-auto w-full max-w-[708px] flex flex-col items-center justify-center gap-5">
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-5">
            {/* Top-Left Button: Julia */}
            <button
              type="button"
              onClick={() => setActiveModal('julia')}
              data-no-drag
              className={UNIFORM_BUTTON_CLASS}
            >
              {!thumbFailed ? (
                <img
                  src="./assets/aistudio/image_89aff782.png"
                  alt="Julia 3D character model preview"
                  referrerPolicy="no-referrer"
                  onError={() => setThumbFailed(true)}
                  draggable={false}
                  className="w-12 h-16 object-cover object-top border border-[#EAE6DF]/15 shrink-0 pointer-events-none select-none"
                />
              ) : (
                <div className="w-12 h-16 bg-[#111110] border border-[#EAE6DF]/15 shrink-0 flex items-center justify-center font-josefin-slab text-sm text-[#EAE6DF]/50">
                  3D
                </div>
              )}
              <div className="min-w-0">
                <div className="font-redaction-35 text-xl md:text-2xl text-[#EAE6DF] leading-tight">
                  Julia
                </div>
                <div className="font-josefin-slab font-light text-base text-[#EAE6DF]/80 group-hover:text-[#EAE6DF] transition-colors leading-snug whitespace-nowrap">
                  3d model built in blender · wip
                </div>
              </div>
            </button>

            {/* Top-Right Button: blog posts + to the right */}
            <button
              type="button"
              onClick={onNavigateToLatestBlog}
              data-no-drag
              className={`${UNIFORM_BUTTON_CLASS} justify-center text-center`}
            >
              <div className="min-w-0 text-center">
                <div className="font-redaction-35 text-xl md:text-2xl text-[#EAE6DF] leading-tight">
                  blog posts
                </div>
                <div className="font-josefin-slab font-light text-base sm:text-lg text-[#EAE6DF]/80 group-hover:text-[#EAE6DF] transition-colors leading-snug">
                  to the right
                </div>
              </div>
            </button>
          </div>

          {/* Bottom-Middle Button: Special Presentation */}
          <button
            type="button"
            onClick={() => setActiveModal('presentation')}
            data-no-drag
            className={`${UNIFORM_BUTTON_CLASS} justify-center text-center`}
          >
            <div className="min-w-0 text-center">
              <div className="font-redaction-35 text-xl md:text-2xl text-[#EAE6DF] leading-tight">
                a special presentation
              </div>
              <div className="font-josefin-slab font-light text-base sm:text-lg text-[#EAE6DF]/80 group-hover:text-[#EAE6DF] transition-colors leading-snug">
                available for a limited time
              </div>
            </div>
          </button>
        </div>

        <div />
      </div>

      {/* Modal: Julia 3D Model Showcase */}
      {activeModal === 'julia' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Julia 3D model"
          data-no-drag
          onClick={() => setActiveModal(null)}
          className="absolute inset-0 z-40 bg-black/90 flex items-center justify-center p-6 md:p-10"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl border border-[#EAE6DF]/25 bg-[#070706] p-6 md:p-8 flex flex-col gap-5 max-h-[88vh] overflow-y-auto abyss-scroll"
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-redaction-35 text-2xl md:text-4xl text-[#EAE6DF] font-normal tracking-tight">
                Julia
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close Julia details"
                data-no-drag
                className="p-2 border border-[#EAE6DF]/20 text-[#EAE6DF]/70 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
              {!fullImgFailed ? (
                <img
                  src="./assets/aistudio/image_89aff782.png"
                  alt="Julia, blonde 3D character model built in Blender"
                  referrerPolicy="no-referrer"
                  onError={() => setFullImgFailed(true)}
                  draggable={false}
                  className="w-48 sm:w-56 h-auto object-contain border border-[#EAE6DF]/20 shrink-0 select-none"
                />
              ) : (
                <div className="w-48 sm:w-56 aspect-[4/5] bg-[#111110] border border-[#EAE6DF]/20 flex items-center justify-center font-josefin-slab text-lg text-[#EAE6DF]/60">
                  Julia (3D Model WIP)
                </div>
              )}

              <div className="flex flex-col justify-between gap-4 text-left">
                <p className="font-josefin-slab font-light text-2xl sm:text-[1.7rem] text-[#EAE6DF]/90 leading-[1.55] tracking-wide">
                  julia, a 3d model built in blender. wip. following{' '}
                  <a
                    href={TOMCAT_PLAYLIST_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-no-drag
                    className="inline-flex items-baseline gap-1.5 underline underline-offset-4 decoration-[#EAE6DF]/85 hover:decoration-[#EAE6DF] hover:text-white transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
                  >
                    <span>tomcat&apos;s 3d character series.</span>
                    <ExternalLink className="w-4 h-4 self-center shrink-0" aria-hidden="true" />
                  </a>
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onOpenMoreJulia();
                  }}
                  data-no-drag
                  className="inline-flex items-center self-start px-4 py-2 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/85 font-josefin-slab text-base sm:text-lg tracking-wide hover:text-[#EAE6DF] hover:border-[#EAE6DF]/75 hover:bg-[#EAE6DF]/[0.05] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
                >
                  more Julia
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Limited Time Presentation */}
      {activeModal === 'presentation' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="a special presentation"
          data-no-drag
          onClick={() => setActiveModal(null)}
          className="absolute inset-0 z-40 bg-black/90 flex items-center justify-center p-6 md:p-10"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl border border-[#EAE6DF]/25 bg-[#070706] p-6 md:p-10 flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-josefin-slab font-light text-base text-[#EAE6DF]/70">
                  available for a limited time
                </div>
                <h3 className="mt-1 font-redaction-35 text-2xl md:text-4xl text-[#EAE6DF] font-normal tracking-tight">
                  a special presentation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close presentation notice"
                data-no-drag
                className="p-2 border border-[#EAE6DF]/20 text-[#EAE6DF]/70 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="font-josefin-slab font-light text-2xl sm:text-[1.7rem] text-[#EAE6DF]/90 leading-[1.55] tracking-wide">
              this transmission is being prepared. check back soon.
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
