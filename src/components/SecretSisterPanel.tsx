import React, { useEffect } from 'react';
import { soundEngine } from '../utils/soundEngine';

interface SecretSisterPanelProps {
  onReturn: () => void;
}

export const SecretSisterPanel: React.FC<SecretSisterPanelProps> = ({ onReturn }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onReturn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onReturn]);

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="sister"
      data-no-drag
      className="fixed inset-0 z-50 w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-8 py-12 md:px-20 md:py-16">
        <div className="min-[1025px]:mt-4">
          <h2 className="font-redaction-35 text-3xl md:text-5xl tracking-tight text-[#EAE6DF] font-normal">
            sister
          </h2>
        </div>

        <div className="my-auto max-w-4xl">
          <p className="font-josefin-slab font-light text-2xl sm:text-[1.8rem] md:text-[2rem] text-[#EAE6DF]/90 leading-[1.6] tracking-wide">
            i have been very mean to my older sister in the last several years. this comes from a place of envy. i&apos;ve always looked up to her. i have tried to mend my relationship with her in recent times, and it has been okay for the most part. we are on good terms, i think.
          </p>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              onReturn();
            }}
            data-no-drag
            className="px-6 py-2.5 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/85 font-josefin-slab text-lg md:text-xl tracking-wide hover:text-[#EAE6DF] hover:border-[#EAE6DF]/75 hover:bg-[#EAE6DF]/[0.05] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            return to the abyss
          </button>
        </div>
      </div>
    </section>
  );
};
