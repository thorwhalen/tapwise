/**
 * Listen to one element's pointer events and report finished gestures.
 *
 * Works for a finger, a pen and a mouse alike (pointer events). Coordinates are relative to the
 * element. Only the first pointer is followed: a second finger is ignored, not misread. A pointer
 * cancelled by the browser (it decided the touch was a native scroll) produces nothing.
 */
import { createTapPairer, DEFAULT_GESTURE_CONFIG, recognize, type Gesture, type GestureConfig, type Point } from './recognizer';

export interface GestureHandlers {
  /** a finished gesture, with the viewport point where it started (for hit-testing) */
  onGesture: (g: Gesture, client: { x: number; y: number }) => void;
  /** a touch that was neither a tap nor a swipe (it moved a little, then stopped) */
  onUnclear?: () => void;
  /** a finger went down, for immediate feedback (a touch ripple) */
  onDown?: (at: { x: number; y: number }) => void;
  /** should a tap at this viewport point wait to see if a second tap follows? */
  wantsDoubleTap: (client: { x: number; y: number }) => boolean;
  config?: GestureConfig;
}

export function attachGestures(el: HTMLElement, handlers: GestureHandlers): () => void {
  const config = handlers.config ?? DEFAULT_GESTURE_CONFIG;
  let active: { id: number; path: Point[]; origin: DOMRect } | null = null;
  // the viewport point of the most recent tap start, for the pairer's hit test
  const clientOf = new WeakMap<Point, { x: number; y: number }>();

  const pairer = createTapPairer(
    (g) => handlers.onGesture(g, clientOf.get(g.at) ?? { x: 0, y: 0 }),
    {
      config,
      wantsDoubleTap: (at) => handlers.wantsDoubleTap(clientOf.get(at) ?? { x: 0, y: 0 }),
    },
  );

  // coordinates inside the element's border, where its edge zones are drawn
  const local = (e: PointerEvent, origin: DOMRect): Point => ({
    x: e.clientX - origin.left - el.clientLeft,
    y: e.clientY - origin.top - el.clientTop,
    t: e.timeStamp,
  });

  function down(e: PointerEvent) {
    if (active || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const origin = el.getBoundingClientRect();
    const p = local(e, origin);
    clientOf.set(p, { x: e.clientX, y: e.clientY });
    active = { id: e.pointerId, path: [p], origin };
    pairer.down(p);
    handlers.onDown?.({ x: p.x, y: p.y });
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* some synthetic pointers cannot be captured; following them still works */
    }
  }

  function move(e: PointerEvent) {
    if (!active || e.pointerId !== active.id) return;
    active.path.push(local(e, active.origin));
  }

  function up(e: PointerEvent) {
    if (!active || e.pointerId !== active.id) return;
    const { path, origin } = active;
    path.push(local(e, origin));
    active = null;
    const g = recognize(path, { width: el.clientWidth, height: el.clientHeight }, config);
    if (g) pairer.push(g);
    else {
      pairer.flush();
      handlers.onUnclear?.();
    }
  }

  function cancel(e: PointerEvent) {
    if (active && e.pointerId === active.id) {
      active = null;
      pairer.flush();
    }
  }

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);
  return () => {
    pairer.flush();
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', cancel);
  };
}

export type { Gesture };
