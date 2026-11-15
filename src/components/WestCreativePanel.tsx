import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import {
  BOUNCY_STOP_SPEED_PX_SEC,
  PhysicsBoxBounds,
  PointerSample,
  clampBoxToBounds,
  computeThrowVelocity,
  stepBouncyBody,
} from '../utils/bouncyPhysics';

interface WestCreativePanelProps {
  onNavigateToLatestBlog: () => void;
  onOpenMoreJulia: () => void;
  onModalOpenChange?: (isOpen: boolean) => void;
  reopenJuliaTrigger?: number;
}

type CreativeModal = 'julia' | 'presentation' | null;

const TOMCAT_PLAYLIST_URL =
  'https://www.youtube.com/playlist?list=PLok698dKQ_Hj10eKx73qPJRktkB1r8SN5';

const UNIFORM_BUTTON_CLASS =
  'group w-full sm:w-[388px] md:w-[404px] h-[116px] sm:h-[124px] phone-landscape:!h-[92px] border border-[#EAE6DF]/25 bg-[#070706] p-4 px-5 text-left flex items-center gap-4 hover:border-[#EAE6DF]/70 hover:bg-[#EAE6DF]/[0.04] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]';

export const WestCreativePanel: React.FC<WestCreativePanelProps> = ({
  onNavigateToLatestBlog,
  onOpenMoreJulia,
  onModalOpenChange,
  reopenJuliaTrigger = 0,
}) => {
  const [activeModal, setActiveModal] = useState<CreativeModal>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [fullImgFailed, setFullImgFailed] = useState(false);
  const [isJuliaMoving, setIsJuliaMoving] = useState(false);
  const [juliaPositioned, setJuliaPositioned] = useState(false);

  const overlayRef = useRef<HTMLDivElement>(null);
  const juliaCardRef = useRef<HTMLDivElement>(null);
  const suppressClickUntilRef = useRef<number>(0);
  const lastBounceSoundRef = useRef<number>(0);

  const physicsRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    isMoving: false,
    rafId: 0,
    lastTimeMs: 0,
  });

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startBoxX: number;
    startBoxY: number;
    startedOnInteractive: boolean;
    dragging: boolean;
    wasDraggedOrMoving: boolean;
    samples: PointerSample[];
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startBoxX: 0,
    startBoxY: 0,
    startedOnInteractive: false,
    dragging: false,
    wasDraggedOrMoving: false,
    samples: [],
  });

  const getBounds = useCallback((): PhysicsBoxBounds => {
    const overlay = overlayRef.current;
    const card = juliaCardRef.current;
    const vw = overlay?.clientWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1024);
    const vh = overlay?.clientHeight ?? (typeof window !== 'undefined' ? window.innerHeight : 768);
    const cw = card?.offsetWidth ?? 672;
    const ch = card?.offsetHeight ?? 400;
    return {
      minX: 0,
      maxX: Math.max(0, vw - cw),
      minY: 0,
      maxY: Math.max(0, vh - ch),
    };
  }, []);

  const applyCardTransform = useCallback((x: number, y: number) => {
    if (juliaCardRef.current) {
      juliaCardRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  }, []);

  const stopPhysicsLoop = useCallback(() => {
    if (physicsRef.current.rafId) {
      window.cancelAnimationFrame(physicsRef.current.rafId);
      physicsRef.current.rafId = 0;
    }
  }, []);

  const startPhysicsLoop = useCallback(() => {
    stopPhysicsLoop();
    physicsRef.current.isMoving = true;
    physicsRef.current.lastTimeMs = performance.now();
    setIsJuliaMoving(true);

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - physicsRef.current.lastTimeMs) / 1000));
      physicsRef.current.lastTimeMs = now;

      const bounds = getBounds();
      const next = stepBouncyBody(
        {
          x: physicsRef.current.x,
          y: physicsRef.current.y,
          vx: physicsRef.current.vx,
          vy: physicsRef.current.vy,
          isMoving: true,
        },
        bounds,
        dtSec
      );

      physicsRef.current.x = next.x;
      physicsRef.current.y = next.y;
      physicsRef.current.vx = next.vx;
      physicsRef.current.vy = next.vy;
      applyCardTransform(next.x, next.y);

      if (next.bounced && now - lastBounceSoundRef.current >= 32) {
        lastBounceSoundRef.current = now;
        soundEngine.playPop();
      }

      if (!next.isMoving) {
        physicsRef.current.isMoving = false;
        physicsRef.current.rafId = 0;
        dragRef.current.wasDraggedOrMoving = false;
        setIsJuliaMoving(false);
        return;
      }

      physicsRef.current.rafId = window.requestAnimationFrame(tick);
    };

    physicsRef.current.rafId = window.requestAnimationFrame(tick);
  }, [applyCardTransform, getBounds, stopPhysicsLoop]);

  useEffect(() => {
    if (reopenJuliaTrigger > 0) {
      setActiveModal('julia');
    }
  }, [reopenJuliaTrigger]);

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

  // Center mini Julia window cleanly on open and clamp on viewport resize
  useLayoutEffect(() => {
    if (activeModal !== 'julia') {
      stopPhysicsLoop();
      physicsRef.current.isMoving = false;
      physicsRef.current.vx = 0;
      physicsRef.current.vy = 0;
      setIsJuliaMoving(false);
      setJuliaPositioned(false);
      return;
    }

    const bounds = getBounds();
    const startX = Math.round(bounds.maxX / 2);
    const startY = Math.round(bounds.maxY / 2);
    physicsRef.current.x = startX;
    physicsRef.current.y = startY;
    physicsRef.current.vx = 0;
    physicsRef.current.vy = 0;
    physicsRef.current.isMoving = false;
    applyCardTransform(startX, startY);
    setJuliaPositioned(true);
    setIsJuliaMoving(false);

    const onResize = () => {
      const b = getBounds();
      const clamped = clampBoxToBounds(physicsRef.current.x, physicsRef.current.y, b);
      physicsRef.current.x = clamped.x;
      physicsRef.current.y = clamped.y;
      applyCardTransform(clamped.x, clamped.y);
    };

    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      stopPhysicsLoop();
    };
  }, [activeModal, applyCardTransform, getBounds, stopPhysicsLoop]);

  // Window-level drag & throw listeners for mini Julia window
  useEffect(() => {
    if (activeModal !== 'julia') return;

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      if (dragRef.current.pointerId !== null && e.pointerId !== dragRef.current.pointerId) return;

      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;

      if (!dragRef.current.dragging && Math.hypot(dx, dy) > 6) {
        dragRef.current.dragging = true;
        dragRef.current.wasDraggedOrMoving = true;
        setIsJuliaMoving(true);
      }

      if (dragRef.current.dragging) {
        const bounds = getBounds();
        const clamped = clampBoxToBounds(
          dragRef.current.startBoxX + dx,
          dragRef.current.startBoxY + dy,
          bounds
        );
        physicsRef.current.x = clamped.x;
        physicsRef.current.y = clamped.y;
        applyCardTransform(clamped.x, clamped.y);

        const now = performance.now();
        const samples = dragRef.current.samples;
        samples.push({ x: e.clientX, y: e.clientY, t: now });
        if (samples.length > 10) {
          samples.shift();
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      if (dragRef.current.pointerId !== null && e.pointerId !== dragRef.current.pointerId) return;

      const wasDragging = dragRef.current.dragging;
      const samples = [...dragRef.current.samples];

      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.dragging = false;

      if (wasDragging || dragRef.current.wasDraggedOrMoving) {
        suppressClickUntilRef.current = performance.now() + 90;
      }

      if (wasDragging) {
        const { vx, vy } = computeThrowVelocity(samples);
        const speed = Math.hypot(vx, vy);
        if (speed >= BOUNCY_STOP_SPEED_PX_SEC) {
          physicsRef.current.vx = vx;
          physicsRef.current.vy = vy;
          startPhysicsLoop();
        } else {
          physicsRef.current.vx = 0;
          physicsRef.current.vy = 0;
          physicsRef.current.isMoving = false;
          dragRef.current.wasDraggedOrMoving = false;
          setIsJuliaMoving(false);
        }
      } else {
        physicsRef.current.isMoving = false;
        dragRef.current.wasDraggedOrMoving = false;
        setIsJuliaMoving(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [activeModal, applyCardTransform, getBounds, startPhysicsLoop]);

  const handleJuliaCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    const startedOnInteractive = Boolean(target?.closest('button, a'));
    const currentlyMoving = physicsRef.current.isMoving;

    stopPhysicsLoop();
    physicsRef.current.vx = 0;
    physicsRef.current.vy = 0;

    // If catching the card mid-bounce or pressing non-interactive area, drag immediately once moved
    const dragImmediately = currentlyMoving || !startedOnInteractive;
    if (currentlyMoving) {
      physicsRef.current.isMoving = false;
      setIsJuliaMoving(true);
    }

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startBoxX: physicsRef.current.x,
      startBoxY: physicsRef.current.y,
      startedOnInteractive,
      dragging: false,
      wasDraggedOrMoving: currentlyMoving,
      samples: [{ x: e.clientX, y: e.clientY, t: performance.now() }],
    };

    if (dragImmediately && startedOnInteractive && currentlyMoving) {
      e.preventDefault();
    }
  };

  return (
    <section
      aria-label="creative endeavors"
      className="relative w-full h-full bg-black text-[#EAE6DF] min-[1025px]:flex min-[1025px]:items-center min-[1025px]:justify-center overflow-hidden select-none"
    >
      <div className="w-full h-full min-[1025px]:w-full min-[1025px]:max-w-[1024px] min-[1025px]:h-auto min-[1025px]:aspect-[4/3] min-[1025px]:max-h-full min-[1025px]:translate-y-4 flex flex-col justify-between px-8 py-10 md:px-20 md:py-14 phone-landscape:px-6 phone-landscape:py-3">
        <div className="min-[1025px]:mt-4">
          <h2 className="font-redaction-35 text-3xl md:text-5xl phone-landscape:text-2xl tracking-tight text-[#EAE6DF] font-normal">
            creative endeavors
          </h2>
        </div>

        {/* Centered uniform-size button cluster: slightly bigger, centered, scaled text */}
        <div className="my-auto self-center mx-auto w-full max-w-[832px] flex flex-col items-center justify-center gap-6 phone-landscape:gap-3">
          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-6 phone-landscape:gap-3">
            {/* Top-Left Button: Julia */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                setActiveModal('julia');
              }}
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
                  className="w-14 h-20 phone-landscape:w-11 phone-landscape:h-16 object-cover object-top border border-[#EAE6DF]/15 shrink-0 pointer-events-none select-none"
                />
              ) : (
                <div className="w-14 h-20 phone-landscape:w-11 phone-landscape:h-16 bg-[#111110] border border-[#EAE6DF]/15 shrink-0 flex items-center justify-center font-josefin-slab text-sm text-[#EAE6DF]/50">
                  3D
                </div>
              )}
              <div className="min-w-0">
                <div className="font-redaction-35 text-2xl md:text-[1.75rem] phone-landscape:text-xl text-[#EAE6DF] leading-tight">
                  Julia
                </div>
                <div className="font-josefin-slab font-light text-base sm:text-lg md:text-[1.15rem] phone-landscape:text-sm text-[#EAE6DF]/80 group-hover:text-[#EAE6DF] transition-colors leading-snug whitespace-nowrap">
                  3d model built in blender · wip
                </div>
              </div>
            </button>

            {/* Top-Right Button: blog posts + to the right */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playPop();
                onNavigateToLatestBlog();
              }}
              data-no-drag
              className={`${UNIFORM_BUTTON_CLASS} justify-center text-center`}
            >
              <div className="min-w-0 text-center">
                <div className="font-redaction-35 text-2xl md:text-[1.75rem] phone-landscape:text-xl text-[#EAE6DF] leading-tight">
                  blog posts
                </div>
                <div className="font-josefin-slab font-light text-base sm:text-lg md:text-[1.15rem] phone-landscape:text-sm text-[#EAE6DF]/80 group-hover:text-[#EAE6DF] transition-colors leading-snug">
                  to the right
                </div>
              </div>
            </button>
          </div>

          {/* Bottom-Middle Button: Special Presentation */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playPop();
              setActiveModal('presentation');
            }}
            data-no-drag
            className={`${UNIFORM_BUTTON_CLASS} justify-center text-center`}
          >
            <div className="min-w-0 text-center">
              <div className="font-redaction-35 text-2xl md:text-[1.75rem] phone-landscape:text-xl text-[#EAE6DF] leading-tight">
                a special presentation
              </div>
              <div className="font-josefin-slab font-light text-base sm:text-lg md:text-[1.15rem] phone-landscape:text-sm text-[#EAE6DF]/80 group-hover:text-[#EAE6DF] transition-colors leading-snug">
                available for a limited time
              </div>
            </div>
          </button>
        </div>

        <div />
      </div>

      {/* Modal: Draggable & Bouncy Physics Julia Mini Window */}
      {activeModal === 'julia' && (
        <div
          ref={overlayRef}
          role="dialog"
          aria-modal="true"
          aria-label="Julia 3D model"
          data-no-drag
          onClick={() => {
            if (performance.now() < suppressClickUntilRef.current || isJuliaMoving) return;
            setActiveModal(null);
          }}
          className="absolute inset-0 z-40 bg-black/90 overflow-hidden"
        >
          <div
            ref={juliaCardRef}
            data-no-drag
            data-moving={isJuliaMoving ? 'true' : 'false'}
            onPointerDown={handleJuliaCardPointerDown}
            onClickCapture={(e) => {
              if (
                isJuliaMoving ||
                dragRef.current.wasDraggedOrMoving ||
                performance.now() < suppressClickUntilRef.current
              ) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            style={{
              opacity: juliaPositioned ? 1 : 0,
              touchAction: 'none',
            }}
            className={`absolute top-0 left-0 w-[calc(100%-2rem)] sm:w-full max-w-2xl border border-[#EAE6DF]/25 bg-[#070706] p-6 md:p-8 flex flex-col gap-5 max-h-[88vh] overflow-y-auto abyss-scroll will-change-transform ${
              isJuliaMoving ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div
              className={`flex items-start justify-between gap-4 ${
                isJuliaMoving ? 'pointer-events-none' : ''
              }`}
            >
              <h3 className="font-redaction-35 text-2xl md:text-4xl text-[#EAE6DF] font-normal tracking-tight">
                Julia
              </h3>
              <button
                type="button"
                disabled={isJuliaMoving}
                onClick={() => {
                  if (isJuliaMoving) return;
                  soundEngine.playPop();
                  setActiveModal(null);
                }}
                aria-label="Close Julia details"
                data-no-drag
                className="p-2 border border-[#EAE6DF]/20 text-[#EAE6DF]/70 hover:text-[#EAE6DF] hover:border-[#EAE6DF]/60 transition-colors cursor-pointer disabled:pointer-events-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`flex flex-col sm:flex-row gap-6 items-center sm:items-start ${
                isJuliaMoving ? 'pointer-events-none' : ''
              }`}
            >
              {!fullImgFailed ? (
                <img
                  src="./assets/aistudio/image_89aff782.png"
                  alt="Julia, blonde 3D character model built in Blender"
                  referrerPolicy="no-referrer"
                  onError={() => setFullImgFailed(true)}
                  draggable={false}
                  className="w-48 sm:w-56 h-auto object-contain border border-[#EAE6DF]/20 shrink-0 select-none pointer-events-none"
                />
              ) : (
                <div className="w-48 sm:w-56 aspect-[4/5] bg-[#111110] border border-[#EAE6DF]/20 flex items-center justify-center font-josefin-slab text-lg text-[#EAE6DF]/60 pointer-events-none">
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
                    tabIndex={isJuliaMoving ? -1 : 0}
                    data-no-drag
                    className="inline-flex items-baseline gap-1.5 underline underline-offset-4 decoration-[#EAE6DF]/85 hover:decoration-[#EAE6DF] hover:text-white transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF]"
                  >
                    <span>tomcat&apos;s 3d character series.</span>
                    <ExternalLink className="w-4 h-4 self-center shrink-0" aria-hidden="true" />
                  </a>
                </p>

                <button
                  type="button"
                  disabled={isJuliaMoving}
                  onClick={() => {
                    if (isJuliaMoving) return;
                    soundEngine.playPop();
                    setActiveModal(null);
                    onOpenMoreJulia();
                  }}
                  data-no-drag
                  className="inline-flex items-center self-start px-4 py-2 border border-[#EAE6DF]/30 bg-black text-[#EAE6DF]/85 font-josefin-slab text-base sm:text-lg tracking-wide hover:text-[#EAE6DF] hover:border-[#EAE6DF]/75 hover:bg-[#EAE6DF]/[0.05] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#EAE6DF] disabled:pointer-events-none"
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
                onClick={() => {
                  soundEngine.playPop();
                  setActiveModal(null);
                }}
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
