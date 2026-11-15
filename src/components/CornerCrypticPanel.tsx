import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CORNER_CRYPTIC_PARAGRAPHS } from '../data/abyssContent';
import { getDiagonalSlideVector } from '../utils/gridLogic';
import {
  SERENITY_PRAYER_WORDS,
  binarySearchMaxFit,
  binarySearchMaxWordCount,
  buildRepeatedWordsText,
  computeNeFontSizePx,
  computeStaticCornerLineHeight,
  computeStaticCornerMaxFontPx,
  splitIntoSentences,
} from '../utils/cornerFit';
import { TypewriterText } from './TypewriterText';

interface CornerCrypticPanelProps {
  panelId: 'NW' | 'NE' | 'SW' | 'SE';
  isActive: boolean;
  visitCount: number;
}

const NE_LINE_HEIGHT_RATIO = 1.45;

export const CornerCrypticPanel: React.FC<CornerCrypticPanelProps> = ({
  panelId,
  isActive,
  visitCount,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);

  const [fittedFontPx, setFittedFontPx] = useState<number>(
    panelId === 'NE' ? 28 : 26
  );
  const [lineHeightRatio, setLineHeightRatio] = useState<number>(NE_LINE_HEIGHT_RATIO);
  const [renderedText, setRenderedText] = useState<string>(
    CORNER_CRYPTIC_PARAGRAPHS[panelId]
  );

  const isSpacedPanel = panelId !== 'NE';

  const sentences = useMemo(() => {
    if (!isSpacedPanel) return [];
    return splitIntoSentences(CORNER_CRYPTIC_PARAGRAPHS[panelId]);
  }, [isSpacedPanel, panelId]);

  const slideVec = getDiagonalSlideVector(panelId);

  const recalculateFit = useCallback(() => {
    const container = containerRef.current;
    const measureEl = measureRef.current;
    if (!container || !measureEl) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const safeHeight = Math.max(80, height - 8);
    measureEl.style.width = `${width}px`;

    if (panelId === 'NE') {
      measureEl.style.lineHeight = String(NE_LINE_HEIGHT_RATIO);
      const neFontPx = computeNeFontSizePx(window.innerWidth, window.innerHeight);
      measureEl.style.fontSize = `${neFontPx}px`;

      const fillSpan = measureEl.querySelector('[data-fill-text]') as HTMLElement | null;
      if (!fillSpan) return;

      let upperBoundWords = Math.max(
        60,
        Math.ceil((width * safeHeight) / Math.max(120, neFontPx * neFontPx * 1.1)) + 80
      );
      while (upperBoundWords < 4000) {
        fillSpan.textContent = buildRepeatedWordsText(SERENITY_PRAYER_WORDS, upperBoundWords);
        if (measureEl.scrollHeight > safeHeight) break;
        upperBoundWords *= 2;
      }

      const maxWordCount = binarySearchMaxWordCount(1, upperBoundWords, (count) => {
        fillSpan.textContent = buildRepeatedWordsText(SERENITY_PRAYER_WORDS, count);
        return measureEl.scrollHeight <= safeHeight;
      });

      const finalText = buildRepeatedWordsText(
        SERENITY_PRAYER_WORDS,
        Math.max(1, maxWordCount)
      );
      setLineHeightRatio(NE_LINE_HEIGHT_RATIO);
      setFittedFontPx(neFontPx);
      setRenderedText(finalText);
    } else {
      const nextLineHeight = computeStaticCornerLineHeight(window.innerHeight);
      measureEl.style.lineHeight = String(nextLineHeight);

      const maxStaticFontPx = computeStaticCornerMaxFontPx(
        window.innerWidth,
        window.innerHeight
      );

      const bestFontPx = binarySearchMaxFit(10, maxStaticFontPx, (candidatePx) => {
        measureEl.style.fontSize = `${candidatePx}px`;
        return measureEl.scrollHeight <= safeHeight;
      });

      setLineHeightRatio(nextLineHeight);
      setFittedFontPx(bestFontPx);
      setRenderedText(CORNER_CRYPTIC_PARAGRAPHS[panelId]);
    }
  }, [panelId]);

  useLayoutEffect(() => {
    recalculateFit();

    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      recalculateFit();
    });
    observer.observe(container);

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) recalculateFit();
      });
    }

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [recalculateFit]);

  return (
    <section
      aria-label={`${panelId} panel`}
      className="relative w-full h-full bg-black text-[#EAE6DF] flex items-start justify-start p-5 sm:p-8 md:px-14 md:py-10 phone-landscape:py-3 phone-landscape:px-6 overflow-hidden select-none"
    >
      <div
        ref={containerRef}
        style={{
          transform: isActive
            ? 'translate3d(0, 0, 0)'
            : `translate3d(${slideVec.x * 1.5}px, ${slideVec.y * 1.5}px, 0)`,
          opacity: isActive ? 1 : 0,
          transition:
            'transform 1100ms cubic-bezier(0.16, 1, 0.3, 1), opacity 1100ms ease-out',
        }}
        className="relative w-full h-full flex items-start justify-start overflow-hidden"
      >
        <TypewriterText
          text={renderedText}
          sentences={isSpacedPanel ? sentences : undefined}
          humanTyping={isSpacedPanel}
          isActive={isActive}
          visitTrigger={visitCount}
          speedMs={panelId === 'NE' ? 18 : 26}
          charsPerTick={panelId === 'NE' ? 4 : 1}
          style={{
            fontSize: `${fittedFontPx}px`,
            lineHeight: lineHeightRatio,
          }}
          className="font-sankofa lowercase w-full text-[#EAE6DF]/90 font-normal text-left tracking-wide"
        />

        {/* Hidden DOM measurement mirror matching exact stacked/paragraph layout */}
        <div
          ref={measureRef}
          aria-hidden="true"
          className="font-sankofa lowercase tracking-wide text-left font-normal invisible pointer-events-none fixed top-0 left-0 -z-50 m-0 p-0"
        >
          {!isSpacedPanel ? (
            <p className="m-0 p-0">
              <span data-fill-text />
              <span className="inline-block w-[7px] h-[0.75em] ml-1.5 align-middle" />
            </p>
          ) : (
            <div className="flex flex-col gap-0 m-0 p-0">
              {sentences.map((s, idx) => (
                <p key={idx} className="m-0 p-0">
                  {s}
                  {idx === sentences.length - 1 && (
                    <span className="inline-block w-[7px] h-[0.75em] ml-1.5 align-middle" />
                  )}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
