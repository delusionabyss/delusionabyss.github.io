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

        <div className="my-auto max-w-2xl">
          <a
            href="https://joisubtitles.ai.studio"
            target="_blank"
            rel="noopener noreferrer"
            data-no-drag
            className="group block border border-[#EAE6DF]/25 bg-[#070706] p-6 md:p-8 transition-colors hover:border-[#EAE6DF]/70 hover:bg-[#EAE6DF]/[0.04] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-redaction-35 text-2xl md:text-4xl text-[#EAE6DF] font-normal tracking-tight">
                  JOI Subtitles
                </span>
                <span className="font-josefin-slab font-light text-base md:text-lg text-[#EAE6DF]/65 group-hover:text-[#EAE6DF]/90 transition-colors">
                  joisubtitles.ai.studio
                </span>
              </div>
              <ExternalLink
                className="w-5 h-5 shrink-0 text-[#EAE6DF]/55 group-hover:text-[#EAE6DF] transition-colors"
                aria-hidden="true"
              />
            </div>

            <p className="mt-4 font-josefin-slab font-light text-2xl sm:text-[1.75rem] md:text-[1.95rem] text-[#EAE6DF]/90 leading-[1.55] tracking-wide">
              english speech to romanian text caption utility
            </p>
          </a>
        </div>

        <div />
      </div>
    </section>
  );
};
