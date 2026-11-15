import React, { useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { generateHumanTypingSteps } from '../utils/humanTyping';

interface TypewriterTextProps {
  text: string;
  sentences?: string[];
  humanTyping?: boolean;
  isActive: boolean;
  visitTrigger: number;
  speedMs?: number;
  charsPerTick?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  sentences,
  humanTyping = false,
  isActive,
  visitTrigger,
  speedMs = 26,
  charsPerTick = 1,
  className = '',
  style,
}) => {
  const [displayedCount, setDisplayedCount] = useState(0);
  const [humanSlices, setHumanSlices] = useState<string[]>(() =>
    sentences ? sentences.map(() => '') : []
  );
  const [humanActiveIdx, setHumanActiveIdx] = useState(0);
  const [humanDone, setHumanDone] = useState(false);

  const sentenceOffsets = useMemo(() => {
    if (!sentences || sentences.length === 0) return null;
    const offsets: number[] = [];
    let running = 0;
    for (const s of sentences) {
      offsets.push(running);
      running += s.length;
    }
    return { offsets, totalLength: running };
  }, [sentences]);

  const effectiveLength = sentenceOffsets ? sentenceOffsets.totalLength : text.length;

  useEffect(() => {
    if (humanTyping && sentences && sentences.length > 0) {
      if (!isActive) {
        setHumanSlices(sentences.map(() => ''));
        setHumanActiveIdx(0);
        setHumanDone(false);
        return;
      }

      const empty = sentences.map(() => '');
      setHumanSlices(empty);
      setHumanActiveIdx(0);
      setHumanDone(false);

      const steps = generateHumanTypingSteps(sentences);
      let cancelled = false;
      let timerId = 0;
      const working = [...empty];

      const runStep = (stepIdx: number) => {
        if (cancelled) return;
        if (stepIdx >= steps.length) {
          setHumanDone(true);
          return;
        }
        const step = steps[stepIdx];
        timerId = window.setTimeout(() => {
          if (cancelled) return;
          working[step.sentenceIdx] = step.visibleSlice;
          setHumanSlices([...working]);
          setHumanActiveIdx(step.sentenceIdx);
          if (
            step.kind !== 'pause' &&
            (stepIdx % 2 === 0 || step.kind === 'typo' || step.kind === 'backspace')
          ) {
            soundEngine.playTypeTick(step.isSpace);
          }
          runStep(stepIdx + 1);
        }, step.delayMs);
      };

      runStep(0);

      return () => {
        cancelled = true;
        window.clearTimeout(timerId);
      };
    }

    if (!isActive) {
      setDisplayedCount(0);
      return;
    }

    setDisplayedCount(0);
    let current = 0;
    let tickCount = 0;
    const targetText = sentences && sentences.length > 0 ? sentences.join('') : text;

    const interval = window.setInterval(() => {
      current = Math.min(effectiveLength, current + charsPerTick);
      tickCount += 1;
      setDisplayedCount(current);
      if (current <= effectiveLength && tickCount % 2 === 1) {
        const char = targetText[current - 1];
        soundEngine.playTypeTick(char === ' ');
      }
      if (current >= effectiveLength) {
        window.clearInterval(interval);
      }
    }, speedMs);

    return () => window.clearInterval(interval);
  }, [text, sentences, humanTyping, effectiveLength, isActive, visitTrigger, speedMs, charsPerTick]);

  const isTyping = humanTyping
    ? isActive && !humanDone
    : isActive && displayedCount < effectiveLength;

  if (sentences && sentences.length > 0 && sentenceOffsets) {
    let activeIdx = sentences.length - 1;
    if (humanTyping) {
      activeIdx = humanDone ? sentences.length - 1 : humanActiveIdx;
    } else if (displayedCount < effectiveLength) {
      activeIdx = sentenceOffsets.offsets.findIndex(
        (start, idx) => displayedCount < start + sentences[idx].length
      );
      if (activeIdx === -1) activeIdx = sentences.length - 1;
    }

    return (
      <div
        style={style}
        className={`w-full h-full flex flex-col justify-between text-[#EAE6DF]/85 leading-relaxed tracking-wide ${className}`}
        aria-label={text}
      >
        {sentences.map((sentence, idx) => {
          const start = sentenceOffsets.offsets[idx];
          const localTyped = Math.max(0, Math.min(sentence.length, displayedCount - start));
          const slice = humanTyping ? (humanSlices[idx] ?? '') : sentence.slice(0, localTyped);
          const showCursor = idx === activeIdx;

          return (
            <p key={idx} className="grid grid-cols-1 m-0 p-0">
              <span aria-hidden="true" className="col-start-1 row-start-1 invisible select-none">
                {sentence}
              </span>
              <span className="col-start-1 row-start-1">
                {slice}
                {showCursor && (
                  <span
                    aria-hidden="true"
                    className={`inline-block w-[7px] h-[0.75em] ml-1.5 align-middle bg-[#EAE6DF]/75 transition-opacity ${
                      isTyping ? 'opacity-90' : 'animate-pulse-slow'
                    }`}
                  />
                )}
              </span>
            </p>
          );
        })}
      </div>
    );
  }

  const visibleSlice = text.slice(0, displayedCount);

  return (
    <p
      style={style}
      className={`text-[#EAE6DF]/85 leading-relaxed tracking-wide ${className}`}
      aria-label={text}
    >
      <span>{visibleSlice}</span>
      <span
        aria-hidden="true"
        className={`inline-block w-[7px] h-[0.75em] ml-1.5 align-middle bg-[#EAE6DF]/75 transition-opacity ${
          isTyping ? 'opacity-90' : 'animate-pulse-slow'
        }`}
      />
    </p>
  );
};
