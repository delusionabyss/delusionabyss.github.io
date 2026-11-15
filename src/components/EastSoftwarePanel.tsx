import React from 'react';
import { ExternalLink } from 'lucide-react';

export const EastSoftwarePanel: React.FC = () => {
  return (
    <section
      aria-label="software"
      className="relative w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-8 py-12 md:px-20 md:py-16">
        <div className="min-[1025px]:mt-4">
          <h2 className="font-redaction-35 text-3xl md:text-5xl tracking-tight text-[#EAE6DF] font-normal">
            software
          </h2>
        </div>

        <div className="my-auto self-center mx-auto w-full max-w-lg">
          <a
            href="https://joisubtitles.ai.studio"
            target="_blank"
            rel="noopener noreferrer"
            data-no-drag
            className="group block border border-[#EAE6DF]/25 bg-[#070706] p-5 md:p-7 transition-colors hover:border-[#EAE6DF]/70 hover:bg-[#EAE6DF]/[0.04] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            <div className="flex items-center justify-between gap-4">
              <span className="font-redaction-35 text-xl sm:text-2xl md:text-3xl text-[#EAE6DF] font-normal tracking-tight">
                JOI Subtitles
              </span>
              <ExternalLink
                className="w-4 h-4 md:w-5 md:h-5 shrink-0 text-[#EAE6DF]/55 group-hover:text-[#EAE6DF] transition-colors"
                aria-hidden="true"
              />
            </div>

            <p className="mt-3 font-josefin-slab font-light text-lg sm:text-xl md:text-[1.4rem] text-[#EAE6DF]/90 leading-[1.5] tracking-wide">
              english speech to romanian text caption utility
            </p>
          </a>
        </div>

        <div />
      </div>
    </section>
  );
};
