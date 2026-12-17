import React, { Suspense, lazy, useEffect, useRef, useState, useCallback } from 'react';
import {
  PanelId,
  LATEST_BLOG_PANEL_ID,
  SwipeDirection,
  advancePresentationKonamiProgress,
  getCoordForPanel,
  getDirectionFromGridDelta,
  getMultiSlideTransitionSteps,
  moveByDelta,
  resolveSwipeDelta,
} from './utils/gridLogic';
import { soundEngine } from './utils/soundEngine';
import { CenterAbyssPanel } from './components/CenterAbyssPanel';
import { NorthGamePanel } from './components/NorthGamePanel';
import { WestCreativePanel } from './components/WestCreativePanel';
import { EastSoftwarePanel } from './components/EastSoftwarePanel';
import { SouthAboutPanel } from './components/SouthAboutPanel';
import { CornerCrypticPanel } from './components/CornerCrypticPanel';
import { BlogPostPanel } from './components/BlogPostPanel';
import { SecretSisterPanel } from './components/SecretSisterPanel';
import { MoreJuliaPanel } from './components/MoreJuliaPanel';
import { JuliaRendersPanel } from './components/JuliaRendersPanel';

const loadPresentationModule = () => import('./components/PresentationMode');
const PresentationMode = lazy(() =>
  loadPresentationModule().then((m) => ({ default: m.PresentationMode }))
);

export default function App() {
  const [activePanel, setActivePanel] = useState<PanelId>('C');
  const [showSecretSister, setShowSecretSister] = useState<boolean>(false);
  const [showMoreJulia, setShowMoreJulia] = useState<boolean>(false);
  const [showJuliaRenders, setShowJuliaRenders] = useState<boolean>(false);
  const [showPresentation, setShowPresentation] = useState<boolean>(false);
  const [isEnteringPresentation, setIsEnteringPresentation] = useState<boolean>(false);
  const [reopenJuliaCount, setReopenJuliaCount] = useState<number>(0);
  const [isPanelModalOpen, setIsPanelModalOpen] = useState<boolean>(false);
  const [transitionDurationMs, setTransitionDurationMs] = useState<number>(640);

  const [visitCounts, setVisitCounts] = useState<Record<PanelId, number>>({
    NW: 0,
    N: 0,
    NE: 0,
    W: 0,
    C: 1,
    E: 0,
    BLOG_1: 0,
    SW: 0,
    S: 0,
    SE: 0,
  });

  const [audioStarted, setAudioStarted] = useState<boolean>(false);

  // Drag / Swipe state with single-axis lock (strictly up/down OR left/right)
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    lockedAxis: 'x' | 'y' | null;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    dx: 0,
    dy: 0,
    lockedAxis: null,
  });

  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const wheelCooldownRef = useRef<number>(0);
  const transitionTimersRef = useRef<number[]>([]);
  const presentationEntryTimerRef = useRef<number | null>(null);
  const konamiProgressRef = useRef<number>(0);
  const suppressClickUntilRef = useRef<number>(0);

  const isNavigationLocked =
    showSecretSister ||
    showMoreJulia ||
    showJuliaRenders ||
    showPresentation ||
    isEnteringPresentation ||
    isPanelModalOpen;

  useEffect(() => {
    if (isNavigationLocked) {
      konamiProgressRef.current = 0;
    }
  }, [isNavigationLocked]);

  const clearTransitionSoundTimers = useCallback(() => {
    for (const id of transitionTimersRef.current) {
      window.clearTimeout(id);
    }
    transitionTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearTransitionSoundTimers();
      if (presentationEntryTimerRef.current !== null) {
        window.clearTimeout(presentationEntryTimerRef.current);
      }
    };
  }, [clearTransitionSoundTimers]);

  const activePanelRef = useRef<PanelId>('C');
  activePanelRef.current = activePanel;

  const ensureAudioAwake = useCallback(() => {
    if (!audioStarted) {
      const ok = soundEngine.init();
      if (ok) setAudioStarted(true);
    }
  }, [audioStarted]);

  const navigateToPanel = useCallback(
    (target: PanelId) => {
      ensureAudioAwake();
      const prev = activePanelRef.current;
      if (prev === target) return;

      const prevCoord = getCoordForPanel(prev);
      const nextCoord = getCoordForPanel(target);
      const distance = Math.abs(nextCoord.col - prevCoord.col) + Math.abs(nextCoord.row - prevCoord.row);
      const duration = distance > 1 ? 950 : 640;
      setTransitionDurationMs(duration);

      clearTransitionSoundTimers();
      const soundSteps = getMultiSlideTransitionSteps(prev, target, duration);
      for (const step of soundSteps) {
        if (step.delayMs <= 0) {
          soundEngine.playPanelTransition(step.panel);
        } else {
          const tid = window.setTimeout(() => {
            soundEngine.playPanelTransition(step.panel);
          }, step.delayMs);
          transitionTimersRef.current.push(tid);
        }
      }

      setVisitCounts((counts) => ({
        ...counts,
        [target]: (counts[target] || 0) + 1,
      }));
      activePanelRef.current = target;
      setActivePanel(target);
    },
    [clearTransitionSoundTimers, ensureAudioAwake]
  );

  const handleOpenSecretSister = useCallback(() => {
    setShowSecretSister(true);
  }, []);

  const handleCloseSecretSister = useCallback(() => {
    setShowSecretSister(false);
  }, []);

  const handleOpenPresentation = useCallback(() => {
    if (showPresentation || isEnteringPresentation) return;
    konamiProgressRef.current = 0;
    void loadPresentationModule();
    setIsEnteringPresentation(true);
    if (presentationEntryTimerRef.current !== null) {
      window.clearTimeout(presentationEntryTimerRef.current);
    }
    presentationEntryTimerRef.current = window.setTimeout(() => {
      presentationEntryTimerRef.current = null;
      setShowPresentation(true);
      setIsEnteringPresentation(false);
    }, 420);
  }, [isEnteringPresentation, showPresentation]);

  const handleKonamiDirection = useCallback(
    (direction: SwipeDirection): boolean => {
      const { nextProgress, triggered } = advancePresentationKonamiProgress(
        konamiProgressRef.current,
        direction,
        activePanelRef.current
      );
      konamiProgressRef.current = nextProgress;
      if (triggered) {
        ensureAudioAwake();
        soundEngine.playPop();
        handleOpenPresentation();
        return true;
      }
      return false;
    },
    [ensureAudioAwake, handleOpenPresentation]
  );

  // Keyboard navigation (Arrow keys)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isNavigationLocked) return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (handleKonamiDirection('up')) return;
        navigateToPanel(moveByDelta(activePanel, -1, 0));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (handleKonamiDirection('down')) return;
        navigateToPanel(moveByDelta(activePanel, 1, 0));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (handleKonamiDirection('left')) return;
        navigateToPanel(moveByDelta(activePanel, 0, -1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (handleKonamiDirection('right')) return;
        navigateToPanel(moveByDelta(activePanel, 0, 1));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel, handleKonamiDirection, isNavigationLocked, navigateToPanel]);

  // Global window pointermove / pointerup listeners with strict single-axis locking
  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const rawDx = e.clientX - dragRef.current.startX;
      const rawDy = e.clientY - dragRef.current.startY;

      if (!dragRef.current.lockedAxis && Math.hypot(rawDx, rawDy) > 6) {
        dragRef.current.lockedAxis = Math.abs(rawDx) > Math.abs(rawDy) ? 'x' : 'y';
      }

      const axis = dragRef.current.lockedAxis;
      const lockedDx = axis === 'x' ? rawDx : 0;
      const lockedDy = axis === 'y' ? rawDy : 0;

      dragRef.current.dx = lockedDx;
      dragRef.current.dy = lockedDy;

      setDragOffset({ x: lockedDx * 0.42, y: lockedDy * 0.42 });
    };

    const onWindowPointerUp = () => {
      if (!dragRef.current.active) return;
      const { dx, dy } = dragRef.current;
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      dragRef.current.lockedAxis = null;
      setDragOffset({ x: 0, y: 0 });

      if (Math.hypot(dx, dy) > 8) {
        suppressClickUntilRef.current = performance.now() + 90;
      }

      if (isNavigationLocked) return;

      const { dRow, dCol } = resolveSwipeDelta(dx, dy, 24);
      if (dRow !== 0 || dCol !== 0) {
        const direction = getDirectionFromGridDelta(dRow, dCol);
        if (direction && handleKonamiDirection(direction)) return;
        const next = moveByDelta(activePanel, dRow, dCol);
        navigateToPanel(next);
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', onWindowPointerUp, { passive: true });
    window.addEventListener('pointercancel', onWindowPointerUp, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
    };
  }, [activePanel, handleKonamiDirection, isNavigationLocked, navigateToPanel]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isNavigationLocked) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, input, textarea, select')) {
      return;
    }
    ensureAudioAwake();

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      lockedAxis: null,
    };
  };

  // Trackpad / Wheel 2D swipe support anywhere
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (isNavigationLocked) return;
    ensureAudioAwake();

    const now = performance.now();
    if (now - wheelCooldownRef.current < 520) return;

    if (Math.abs(e.deltaX) > 22 || Math.abs(e.deltaY) > 22) {
      const { dRow, dCol } = resolveSwipeDelta(-e.deltaX * 1.6, -e.deltaY * 1.6, 24);
      if (dRow !== 0 || dCol !== 0) {
        wheelCooldownRef.current = now;
        const direction = getDirectionFromGridDelta(dRow, dCol);
        if (direction && handleKonamiDirection(direction)) return;
        navigateToPanel(moveByDelta(activePanel, dRow, dCol));
      }
    }
  };

  const { row: activeRow, col: activeCol } = getCoordForPanel(activePanel);

  return (
    <main
      onPointerDown={handlePointerDown}
      onClickCapture={(e) => {
        if (performance.now() < suppressClickUntilRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onWheel={handleWheel}
      onScroll={(e) => {
        if (e.currentTarget.scrollLeft !== 0) e.currentTarget.scrollLeft = 0;
        if (e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
      }}
      data-active-panel={activePanel}
      className="relative w-screen h-screen overflow-clip bg-black text-[#EAE6DF] select-none cursor-grab active:cursor-grabbing"
    >
      <div
        style={{
          display: showPresentation ? 'none' : undefined,
          transform: `translate3d(calc(${-activeCol * 100}vw + ${dragOffset.x}px), calc(${-activeRow * 100}vh + ${dragOffset.y}px), 0)`,
          transition: dragRef.current.active
            ? 'none'
            : `transform ${transitionDurationMs}ms ${
                transitionDurationMs > 800
                  ? 'cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'cubic-bezier(0.16, 1, 0.3, 1)'
              }`,
        }}
        className="w-[400vw] h-[300vh] grid grid-cols-4 grid-rows-3 will-change-transform"
      >
        {/* Row 0: NW, N, NE, empty */}
        <div className="w-screen h-screen overflow-hidden">
          <CornerCrypticPanel
            panelId="NW"
            isActive={activePanel === 'NW'}
            visitCount={visitCounts.NW}
          />
        </div>

        <div className="w-screen h-screen overflow-hidden">
          <NorthGamePanel onModalOpenChange={setIsPanelModalOpen} />
        </div>

        <div className="w-screen h-screen overflow-hidden">
          <CornerCrypticPanel
            panelId="NE"
            isActive={activePanel === 'NE'}
            visitCount={visitCounts.NE}
          />
        </div>

        <div className="w-screen h-screen overflow-hidden" aria-hidden="true" />

        {/* Row 1: W, C, E, BLOG_1 */}
        <div className="w-screen h-screen overflow-hidden">
          <WestCreativePanel
            onNavigateToLatestBlog={() => {
              konamiProgressRef.current = 0;
              navigateToPanel(LATEST_BLOG_PANEL_ID);
            }}
            onOpenMoreJulia={() => setShowMoreJulia(true)}
            onOpenJuliaRenders={() => setShowJuliaRenders(true)}
            onModalOpenChange={setIsPanelModalOpen}
            reopenJuliaTrigger={reopenJuliaCount}
          />
        </div>

        <div className="w-screen h-screen overflow-hidden">
          <CenterAbyssPanel />
        </div>

        <div className="w-screen h-screen overflow-hidden">
          <EastSoftwarePanel />
        </div>

        <div className="w-screen h-screen overflow-hidden">
          <BlogPostPanel
            onReturnToCreative={() => {
              konamiProgressRef.current = 0;
              navigateToPanel('W');
            }}
          />
        </div>

        {/* Row 2: SW, S, SE, empty */}
        <div className="w-screen h-screen overflow-hidden">
          <CornerCrypticPanel
            panelId="SW"
            isActive={activePanel === 'SW'}
            visitCount={visitCounts.SW}
          />
        </div>

        <div className="w-screen h-screen overflow-hidden">
          <SouthAboutPanel onOpenSecret={handleOpenSecretSister} />
        </div>

        <div className="w-screen h-screen overflow-hidden">
          <CornerCrypticPanel
            panelId="SE"
            isActive={activePanel === 'SE'}
            visitCount={visitCounts.SE}
          />
        </div>

        <div className="w-screen h-screen overflow-hidden" aria-hidden="true" />
      </div>

      {showSecretSister && <SecretSisterPanel onReturn={handleCloseSecretSister} />}
      {showMoreJulia && (
        <MoreJuliaPanel
          onReturn={() => {
            setShowMoreJulia(false);
            setReopenJuliaCount((c) => c + 1);
          }}
        />
      )}
      {showJuliaRenders && (
        <JuliaRendersPanel
          onReturn={() => {
            setShowJuliaRenders(false);
            setReopenJuliaCount((c) => c + 1);
          }}
        />
      )}
      {isEnteringPresentation && (
        <div
          aria-hidden="true"
          data-testid="presentation-entry-curtain"
          className="fixed inset-0 z-50 pointer-events-none overflow-hidden animate-abyss-to-matrix-curtain"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-[#00FF66]/85 shadow-[0_0_24px_4px_rgba(0,255,102,0.55)] animate-matrix-scanline-sweep" />
        </div>
      )}
      {showPresentation && (
        <Suspense fallback={<div className="fixed inset-0 z-50 bg-[#010502]" aria-busy="true" />}>
          <PresentationMode
            onReturnToAbyss={() => {
              konamiProgressRef.current = 0;
              setShowPresentation(false);
              setIsEnteringPresentation(false);
              clearTransitionSoundTimers();
              activePanelRef.current = 'C';
              setActivePanel('C');
            }}
          />
        </Suspense>
      )}
    </main>
  );
}
