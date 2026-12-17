import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PanelId,
  PRESENTATION_KONAMI_SEQUENCE,
  SwipeDirection,
  advancePresentationKonamiProgress,
  getCoordForPanel,
  getDirectionFromGridDelta,
  getPanelAtCoord,
  getSwipeDirectionFromDelta,
  moveByDelta,
  resolveSwipeDelta,
  computeDiagonalFadeDelay,
  getDiagonalSlideVector,
  getMultiSlideTransitionSteps,
  isAbyssUnlocked,
} from './gridLogic';

test('Center panel is at (1, 1) and maps back to C', () => {
  const coord = getCoordForPanel('C');
  assert.deepEqual(coord, { row: 1, col: 1 });
  assert.equal(getPanelAtCoord(1, 1), 'C');
});

test('Swiping UP from CENTER moves to SOUTH panel', () => {
  // User swipes UP -> dy is negative (e.g., -120)
  const delta = resolveSwipeDelta(0, -120);
  assert.deepEqual(delta, { dRow: 1, dCol: 0 });
  const nextPanel = moveByDelta('C', delta.dRow, delta.dCol);
  assert.equal(nextPanel, 'S');
});

test('Swiping DOWN from CENTER moves to NORTH panel', () => {
  // User swipes DOWN -> dy is positive (+120)
  const delta = resolveSwipeDelta(0, 120);
  assert.deepEqual(delta, { dRow: -1, dCol: 0 });
  const nextPanel = moveByDelta('C', delta.dRow, delta.dCol);
  assert.equal(nextPanel, 'N');
});

test('Swiping LEFT from CENTER moves to EAST panel, RIGHT moves to WEST', () => {
  const leftSwipe = resolveSwipeDelta(-150, 10);
  assert.deepEqual(leftSwipe, { dRow: 0, dCol: 1 });
  assert.equal(moveByDelta('C', leftSwipe.dRow, leftSwipe.dCol), 'E');

  const rightSwipe = resolveSwipeDelta(150, -5);
  assert.deepEqual(rightSwipe, { dRow: 0, dCol: -1 });
  assert.equal(moveByDelta('C', rightSwipe.dRow, rightSwipe.dCol), 'W');
});

test('Swipes are strictly orthogonal (only up, down, left, right) and corners are reached via two orthogonal swipes', () => {
  // Even if user drags both X and Y, only the dominant axis moves
  const mostlyVertical = resolveSwipeDelta(60, 120);
  assert.deepEqual(mostlyVertical, { dRow: -1, dCol: 0 });
  const northPanel = moveByDelta('C', mostlyVertical.dRow, mostlyVertical.dCol);
  assert.equal(northPanel, 'N');

  // From N, swiping right (dx > 0) moves to NW
  const rightSwipe = resolveSwipeDelta(100, 30);
  assert.deepEqual(rightSwipe, { dRow: 0, dCol: -1 });
  assert.equal(moveByDelta(northPanel, rightSwipe.dRow, rightSwipe.dCol), 'NW');
});

test('Bounds prevent moving outside valid grid panels including BLOG_1 right of E', () => {
  assert.equal(moveByDelta('NW', -1, -1), 'NW');
  assert.equal(moveByDelta('SE', 1, 1), 'SE');
  assert.equal(moveByDelta('NE', 0, 1), 'NE');
  assert.equal(moveByDelta('SE', 0, 1), 'SE');
  assert.equal(moveByDelta('E', 0, 1), 'BLOG_1');
  assert.equal(moveByDelta('BLOG_1', 0, 1), 'BLOG_1');
  assert.equal(moveByDelta('BLOG_1', -1, 0), 'BLOG_1');
  assert.equal(moveByDelta('BLOG_1', 1, 0), 'BLOG_1');
  assert.equal(moveByDelta('BLOG_1', 0, -1), 'E');
  assert.equal(getPanelAtCoord(1, 3), 'BLOG_1');
  assert.equal(getPanelAtCoord(0, 3), null);
  assert.equal(getPanelAtCoord(2, 3), null);
  assert.equal(getPanelAtCoord(-1, 0), null);
  assert.equal(getPanelAtCoord(3, 2), null);
});

test('Diagonal fade delay orders items diagonally based on corner orientation', () => {
  // In NW (top-left), (0,0) has 0 delay, and (2,2) has maximum delay
  const nwFirst = computeDiagonalFadeDelay('NW', 0, 0, 3, 3, 100);
  const nwLast = computeDiagonalFadeDelay('NW', 2, 2, 3, 3, 100);
  assert.equal(nwFirst, 0);
  assert.equal(nwLast, 400);

  // In SE (bottom-right), (2,2) has 0 delay, and (0,0) has maximum delay
  const seFirst = computeDiagonalFadeDelay('SE', 2, 2, 3, 3, 100);
  const seLast = computeDiagonalFadeDelay('SE', 0, 0, 3, 3, 100);
  assert.equal(seFirst, 0);
  assert.equal(seLast, 400);

  // In NE (top-right), (0,2) has 0 delay
  assert.equal(computeDiagonalFadeDelay('NE', 0, 2, 3, 3, 100), 0);
  // In SW (bottom-left), (2,0) has 0 delay
  assert.equal(computeDiagonalFadeDelay('SW', 2, 0, 3, 3, 100), 0);

  assert.deepEqual(getDiagonalSlideVector('NW'), { x: -24, y: -24 });
  assert.deepEqual(getDiagonalSlideVector('SE'), { x: 24, y: 24 });
});

test('Abyss secret unlock condition checks cardinal visits and corner attunements', () => {
  assert.equal(isAbyssUnlocked(['C', 'N', 'E', 'S', 'W'], ['NW', 'NE', 'SW']), false);
  assert.equal(
    isAbyssUnlocked(['C', 'N', 'E', 'S', 'W', 'NW', 'NE', 'SW', 'SE'], ['NW', 'NE', 'SW', 'SE']),
    true
  );
});

test('getMultiSlideTransitionSteps emits one step per slide traversed in rapid succession between W and BLOG_1', () => {
  const forward = getMultiSlideTransitionSteps('W', 'BLOG_1', 950);
  assert.deepEqual(
    forward.map((s) => s.panel),
    ['C', 'E', 'BLOG_1']
  );
  assert.equal(forward[0].delayMs, 0);
  assert.ok(forward[1].delayMs > 0 && forward[2].delayMs > forward[1].delayMs);
  assert.ok(forward[2].delayMs <= 250, `Expected rapid overlapping cadence, got ${forward[2].delayMs}ms`);

  const backward = getMultiSlideTransitionSteps('BLOG_1', 'W', 950);
  assert.deepEqual(
    backward.map((s) => s.panel),
    ['E', 'C', 'W']
  );
  assert.equal(backward.length, 3);
});

test('getSwipeDirectionFromDelta ignores micro-jitter and classifies dominant axis direction', () => {
  assert.equal(getSwipeDirectionFromDelta(10, -15, 24), null);
  assert.equal(getSwipeDirectionFromDelta(0, -120, 24), 'up');
  assert.equal(getSwipeDirectionFromDelta(0, 120, 24), 'down');
  assert.equal(getSwipeDirectionFromDelta(-120, 5, 24), 'left');
  assert.equal(getSwipeDirectionFromDelta(120, -5, 24), 'right');
});

test('Presentation Konami swipe sequence triggers on reversed drag gestures matching N, N, S, S, W, E, W, E navigation from C', () => {
  // Pulling down (dy > 0) moves to North ('up'), pulling up (dy < 0) moves to South ('down'),
  // pulling right (dx > 0) moves to West ('left'), pulling left (dx < 0) moves to East ('right').
  const navigationDragDeltas: Record<SwipeDirection, [number, number]> = {
    up: [0, 120],
    down: [0, -120],
    left: [120, 0],
    right: [-120, 0],
  };

  let panel: PanelId = 'C';
  let progress = 0;
  let triggeredCount = 0;

  for (let i = 0; i < PRESENTATION_KONAMI_SEQUENCE.length; i++) {
    const [dx, dy] = navigationDragDeltas[PRESENTATION_KONAMI_SEQUENCE[i]];
    const { dRow, dCol } = resolveSwipeDelta(dx, dy);
    const dir = getDirectionFromGridDelta(dRow, dCol)!;
    const res = advancePresentationKonamiProgress(progress, dir, panel);
    progress = res.nextProgress;
    if (res.triggered) {
      triggeredCount++;
    } else {
      assert.equal(progress, i + 1);
      panel = moveByDelta(panel, dRow, dCol);
    }
  }

  assert.equal(triggeredCount, 1);
  assert.equal(progress, 0);
});

test('Presentation Konami sequence does NOT trigger when started off-center, unreversed, or interrupted', () => {
  const offCenterPanels: PanelId[] = ['N', 'S', 'W', 'E', 'NW', 'NE', 'SW', 'SE', 'BLOG_1'];

  for (const startPanel of offCenterPanels) {
    let panel: PanelId = startPanel;
    let progress = 0;
    let triggered = false;
    for (const seqDir of PRESENTATION_KONAMI_SEQUENCE) {
      const { dRow, dCol } = resolveSwipeDelta(
        seqDir === 'left' ? 100 : seqDir === 'right' ? -100 : 0,
        seqDir === 'up' ? 100 : seqDir === 'down' ? -100 : 0
      );
      const dir = getDirectionFromGridDelta(dRow, dCol)!;
      const res = advancePresentationKonamiProgress(progress, dir, panel);
      progress = res.nextProgress;
      if (res.triggered) triggered = true;
      panel = moveByDelta(panel, dRow, dCol);
    }
    assert.equal(triggered, false, `Should not trigger when starting on ${startPanel}`);
  }

  // Wrong direction mid-sequence resets progress
  let p = advancePresentationKonamiProgress(0, 'up', 'C').nextProgress;
  assert.equal(p, 1);
  p = advancePresentationKonamiProgress(p, 'up', 'N').nextProgress;
  assert.equal(p, 2);
  p = advancePresentationKonamiProgress(p, 'left', 'N').nextProgress;
  assert.equal(p, 0);
});

