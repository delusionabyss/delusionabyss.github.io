import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';

interface BlogPostPanelProps {
  onReturnToCreative?: () => void;
}

export const BlogPostPanel: React.FC<BlogPostPanelProps> = ({ onReturnToCreative }) => {
  return (
    <section
      aria-label="blog post 1"
      className="relative w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-8 py-12 md:px-20 md:py-16">
        <div className="min-[1025px]:mt-4">
          <h2 className="font-redaction-35 text-3xl md:text-5xl tracking-tight text-[#EAE6DF] font-normal">
            blog post 1
          </h2>
        </div>

        <div className="my-auto max-w-4xl">
          <p className="font-josefin-slab font-light text-3xl sm:text-4xl md:text-[2.5rem] text-[#EAE6DF]/90 leading-[1.55] tracking-wide">
            is this thing on
          </p>
        </div>

        <div className="flex items-center justify-start">
          {onReturnToCreative && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                onReturnToCreative();
              }}
              data-no-drag
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#EAE6DF]/25 bg-black text-[#EAE6DF]/80 font-josefin-slab text-base sm:text-lg tracking-wide hover:text-[#EAE6DF] hover:border-[#EAE6DF]/65 hover:bg-[#EAE6DF]/[0.04] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>back to creative endeavors</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
