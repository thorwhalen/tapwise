/**
 * Turn one finger's path into a gesture: tap, press (a long touch), or swipe, and where it started.
 *
 * Pure and platform-free: it knows nothing about phones, iPhones or apps. A path is the list of
 * points a pointer went through between going down and going up, in coordinates relative to the
 * surface (0,0 at its top-left). What a gesture *means* (a left-edge swipe is "back" on an iPhone)
 * is the platform profile's business, not this module's.
 *
 * Tolerances are generous by default because the people this is for move slowly and not always
 * in a straight line. Every number is a field of `GestureConfig`, so a caller can tune them.
 */

export interface Point {
  x: number;
  y: number;
  /** milliseconds, from any monotonic clock */
  t: number;
}

export interface Size {
  width: number;
  height: number;
}

export type Direction = 'left' | 'right' | 'up' | 'down';
export type Edge = 'left' | 'right' | 'bottom' | null;

export type RawGesture =
  /** `liftedAt`: when the finger came up (ms), for pairing taps */
  | { kind: 'tap'; at: Point; liftedAt: number }
  | { kind: 'press'; at: Point; ms: number }
  | { kind: 'swipe'; at: Point; dir: Direction; distance: number; edge: Edge };

export interface GestureConfig {
  /** a touch that moves less than this (px) is a tap, not a swipe */
  tapSlop: number;
  /** a touch held longer than this (ms) without moving is a press */
  pressMs: number;
  /** a swipe must travel at least this far (px) along its main direction */
  swipeMin: number;
  /** a swipe starting this close (px) to the left or right side is an edge swipe */
  edge: number;
  /** a swipe starting this close (px) to the bottom is a bottom-edge swipe */
  bottomEdge: number;
  /** two taps closer in time than this (ms) and in space than `doubleTapSlop` make a double tap */
  doubleTapMs: number;
  doubleTapSlop: number;
}

export const DEFAULT_GESTURE_CONFIG: GestureConfig = Object.freeze({
  tapSlop: 28,
  pressMs: 700,
  swipeMin: 40,
  edge: 28,
  bottomEdge: 52,
  doubleTapMs: 500,
  doubleTapSlop: 40,
});

function edgeOf(p: Point, size: Size, config: GestureConfig): Edge {
  if (p.y >= size.height - config.bottomEdge) return 'bottom';
  if (p.x <= config.edge) return 'left';
  if (p.x >= size.width - config.edge) return 'right';
  return null;
}

/**
 * Classify a finished path. Returns `null` for a path too short to mean anything (a touch that
 * moved more than a tap but less than a swipe): the caller treats that as "nothing happened".
 *
 * >>> recognize([{x:100,y:100,t:0},{x:102,y:101,t:120}], {width:390,height:800}).kind
 * 'tap'
 */
export function recognize(
  path: readonly Point[],
  size: Size,
  config: GestureConfig = DEFAULT_GESTURE_CONFIG,
): RawGesture | null {
  if (path.length === 0) return null;
  const start = path[0];
  const end = path[path.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const farthest = Math.max(...path.map((p) => Math.hypot(p.x - start.x, p.y - start.y)));
  if (farthest < config.tapSlop) {
    const ms = end.t - start.t;
    return ms >= config.pressMs ? { kind: 'press', at: start, ms } : { kind: 'tap', at: start, liftedAt: end.t };
  }
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const distance = horizontal ? Math.abs(dx) : Math.abs(dy);
  if (distance < config.swipeMin) return null;
  const dir: Direction = horizontal ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  return { kind: 'swipe', at: start, dir, distance, edge: edgeOf(start, size, config) };
}

/** A finished gesture after taps have been paired into double taps. */
export type Gesture = RawGesture | { kind: 'doubletap'; at: Point };

/**
 * Pair taps into double taps. Feed it each recognized gesture with `push`, and tell it when a
 * finger goes down with `down`; it calls `emit` with the final gestures.
 *
 * A tap where `wantsDoubleTap(point)` is false is emitted at once (no waiting). A tap where it is
 * true is held: if another finger touches down within `doubleTapMs` of its lift, near it, the
 * pairer waits for that touch to end; a second tap makes a double tap. Otherwise the held tap is
 * emitted as a tap. Measuring from the lift, not from the first touch, is what lets a slow tapper
 * (a long first touch) still double tap.
 *
 * Timers are injected so tests can drive time.
 */
export function createTapPairer(
  emit: (g: Gesture) => void,
  {
    wantsDoubleTap,
    config = DEFAULT_GESTURE_CONFIG,
    setTimer = (fn: () => void, ms: number) => setTimeout(fn, ms) as unknown as number,
    clearTimer = (id: number) => clearTimeout(id),
  }: {
    wantsDoubleTap: (at: Point) => boolean;
    config?: GestureConfig;
    setTimer?: (fn: () => void, ms: number) => number;
    clearTimer?: (id: number) => void;
  },
) {
  let pending: { tap: Extract<RawGesture, { kind: 'tap' }>; timer: number | null } | null = null;

  function flush() {
    if (!pending) return;
    const { tap, timer } = pending;
    if (timer !== null) clearTimer(timer);
    pending = null;
    emit(tap);
  }

  const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) <= config.doubleTapSlop;

  return {
    /** a finger touched down: keep a held tap waiting while this touch may be its second tap */
    down(at: Point) {
      if (!pending) return;
      if (at.t - pending.tap.liftedAt <= config.doubleTapMs && near(at, pending.tap.at)) {
        if (pending.timer !== null) clearTimer(pending.timer);
        pending.timer = null;
      } else {
        flush();
      }
    },
    push(raw: RawGesture) {
      // a touch held a little long is still meant as a tap, and can be half of a double tap
      const g: RawGesture = raw.kind === 'press' ? { kind: 'tap', at: raw.at, liftedAt: raw.at.t + raw.ms } : raw;
      if (g.kind !== 'tap') {
        flush();
        emit(g);
        return;
      }
      if (pending) {
        const close = g.at.t - pending.tap.liftedAt <= config.doubleTapMs && near(g.at, pending.tap.at);
        if (close) {
          if (pending.timer !== null) clearTimer(pending.timer);
          pending = null;
          emit({ kind: 'doubletap', at: g.at });
          return;
        }
        flush();
      }
      if (!wantsDoubleTap(g.at)) {
        emit(g);
        return;
      }
      pending = { tap: g, timer: setTimer(flush, config.doubleTapMs) };
    },
    /** Emit any held tap now (a touch was cancelled, or the surface goes away). */
    flush,
  };
}
