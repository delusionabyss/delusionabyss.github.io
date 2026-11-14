import React from 'react';

interface SouthAboutPanelProps {
  onOpenSecret: () => void;
}

export const SouthAboutPanel: React.FC<SouthAboutPanelProps> = ({ onOpenSecret }) => {
  return (
    <section
      aria-label="about"
      className="relative w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-8 py-12 md:px-20 md:py-16">
        <div className="min-[1025px]:mt-4">
          <h2 className="font-redaction-35 text-3xl md:text-5xl tracking-tight text-[#EAE6DF] font-normal">
            about
          </h2>
        </div>

        <div className="my-auto max-w-4xl">
          <p className="font-josefin-slab font-light text-2xl sm:text-[1.8rem] md:text-[2rem] text-[#EAE6DF]/90 leading-[1.6] tracking-wide">
            i would describe myself as &ldquo;lightning in a bottle&rdquo;. a very rare and unique entity, that you can interact with and understand only if such things are desired. an{' '}
            <button
              type="button"
              onClick={onOpenSecret}
              data-no-drag
              className="inline cursor-pointer no-underline hover:underline hover:decoration-[#EAE6DF]/85 hover:underline-offset-4 hover:text-white transition-all focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
            >
              unreal desire
            </button>
            , if you will.
          </p>
        </div>

        <div />
      </div>
    </section>
  );
};
