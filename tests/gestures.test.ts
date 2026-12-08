import { describe, expect, it } from 'vitest';
import { createTapPairer, recognize, type Gesture, type Point } from '../src/gestures/recognizer';
import { PLATFORMS } from '../src/platform/profiles';

const size = { width: 390, height: 800 };
const line = (x0: number, y0: number, x1: number, y1: number, ms = 300, n = 6): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n, t: (ms * i) / n }));

describe('recognize', () => {
  it('reads a short still touch as a tap and a long one as a press', () => {
    expect(recognize(line(100, 100, 104, 103, 150), size)?.kind).toBe('tap');
    expect(recognize(line(100, 100, 104, 103, 900), size)?.kind).toBe('press');
  });

  it('forgives a wobbly tap', () => {
    const wobble = [
      { x: 100, y: 100, t: 0 },
      { x: 110, y: 108, t: 60 },
      { x: 103, y: 101, t: 120 },
    ];
    expect(recognize(wobble, size)?.kind).toBe('tap');
  });

  it('reads swipes and their direction', () => {
    expect(recognize(line(300, 400, 120, 410), size)).toMatchObject({ kind: 'swipe', dir: 'left', edge: null });
    expect(recognize(line(200, 600, 210, 300), size)).toMatchObject({ kind: 'swipe', dir: 'up' });
  });

  it('marks where a swipe starts: left edge, right edge, bottom', () => {
    expect(recognize(line(5, 400, 200, 400), size)).toMatchObject({ dir: 'right', edge: 'left' });
    expect(recognize(line(385, 400, 150, 400), size)).toMatchObject({ dir: 'left', edge: 'right' });
    expect(recognize(line(195, 790, 195, 500), size)).toMatchObject({ dir: 'up', edge: 'bottom' });
  });

  it('ignores a drag too short to be a swipe', () => {
    expect(recognize(line(100, 100, 130, 100), size)).toBeNull();
  });
});

describe('createTapPairer', () => {
  function harness(wants: boolean) {
    const out: Gesture[] = [];
    const timers: Array<() => void> = [];
    const pairer = createTapPairer((g) => out.push(g), {
      wantsDoubleTap: () => wants,
      setTimer: (fn) => timers.push(fn) - 1,
      clearTimer: (i) => void (timers[i] = () => {}),
    });
    return { out, timers, pairer };
  }
  const tap = (x: number, t: number, holdMs = 60) => ({ kind: 'tap' as const, at: { x, y: 100, t }, liftedAt: t + holdMs });

  it('emits a tap at once where no double tap is wanted', () => {
    const { out, pairer } = harness(false);
    pairer.push(tap(100, 0));
    expect(out.map((g) => g.kind)).toEqual(['tap']);
  });

  it('pairs two quick close taps into a double tap', () => {
    const { out, pairer } = harness(true);
    pairer.push(tap(100, 0));
    pairer.push(tap(110, 300));
    expect(out.map((g) => g.kind)).toEqual(['doubletap']);
  });

  it('lets a lone tap through once the double-tap window closes', () => {
    const { out, timers, pairer } = harness(true);
    pairer.push(tap(100, 0));
    expect(out).toEqual([]);
    timers.forEach((fn) => fn());
    expect(out.map((g) => g.kind)).toEqual(['tap']);
  });

  it('keeps two taps far apart in time as two taps', () => {
    const { out, timers, pairer } = harness(true);
    pairer.push(tap(100, 0));
    pairer.push(tap(100, 900));
    timers.forEach((fn) => fn());
    expect(out.map((g) => g.kind)).toEqual(['tap', 'tap']);
  });

  it('pairs a slow double tap: long touches, a short gap between them', () => {
    // two 300 ms touches, 250 ms apart: the second starts 550 ms after the first
    const { out, timers, pairer } = harness(true);
    pairer.push(tap(100, 0, 300));
    pairer.down({ x: 102, y: 100, t: 550 });
    timers.forEach((fn) => fn()); // the window closes while the second finger is still down
    pairer.push(tap(102, 550, 300));
    expect(out.map((g) => g.kind)).toEqual(['doubletap']);
  });
});

describe('platform interpretation', () => {
  const swipe = (edge: 'left' | 'right' | 'bottom' | null, dir: 'left' | 'right' | 'up' | 'down') =>
    ({ kind: 'swipe', at: { x: 0, y: 0, t: 0 }, dir, distance: 100, edge }) as const;

  it('treats a left-edge swipe to the right as back on both platforms', () => {
    expect(PLATFORMS.ios.interpret(swipe('left', 'right'))).toBe('edge-back');
    expect(PLATFORMS.android.interpret(swipe('left', 'right'))).toBe('edge-back');
  });

  it('treats a right-edge swipe to the left as back on Android only', () => {
    expect(PLATFORMS.ios.interpret(swipe('right', 'left'))).toBe('swipe-left');
    expect(PLATFORMS.android.interpret(swipe('right', 'left'))).toBe('edge-back');
  });

  it('treats a swipe up from the bottom as home', () => {
    expect(PLATFORMS.ios.interpret(swipe('bottom', 'up'))).toBe('home-swipe');
    expect(PLATFORMS.ios.interpret(swipe(null, 'up'))).toBe('swipe-up');
  });
});

describe('a touch held a little long', () => {
  it('pairs with a tap into a double tap', () => {
    const out: string[] = [];
    const timers: Array<() => void> = [];
    const pairer = createTapPairer((g) => out.push(g.kind), {
      wantsDoubleTap: () => true,
      setTimer: (fn) => timers.push(fn) - 1,
      clearTimer: (i) => void (timers[i] = () => {}),
    });
    pairer.push({ kind: 'press', at: { x: 100, y: 100, t: 0 }, ms: 800 });
    pairer.push({ kind: 'tap', at: { x: 102, y: 100, t: 1000 }, liftedAt: 1060 });
    expect(out).toEqual(['doubletap']);
  });
});
