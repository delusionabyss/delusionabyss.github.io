import React from 'react';

export const CenterAbyssPanel: React.FC = () => {
  return (
    <section
      aria-label="delusion abyss"
      className="relative w-full h-full bg-black text-[#EAE6DF] flex items-center justify-center p-6 sm:p-8 overflow-hidden select-none"
    >
      <h1 className="sr-only">delusion abyss</h1>
      <img
        src="./assets/aistudio/delusionabysscrop_28f2affb.png"
        alt="delusion abyss"
        draggable={false}
        className="max-w-[min(82vw,620px)] max-h-[min(68vh,540px)] w-auto h-auto object-contain pointer-events-none select-none"
      />
    </section>
  );
};
