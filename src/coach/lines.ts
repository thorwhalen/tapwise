/**
 * The coach's own fixed lines: what it says about a touch, about help, and when a step or a lesson
 * is done. Kept in one place so the practice screen shows them and the voice build (`src/voice/`)
 * can pre-render every one of them.
 */
import type { MissReason } from '../sim/SimPhone';

/** What to say when a touch did nothing. */
export const MISS_NOTES: Record<MissReason, string> = {
  'nothing-there': 'Nothing happens there. Try again.',
  'long-press': 'That was a long touch. A tap is quick: touch, and lift your finger straight away.',
  unclear: 'Your finger moved a little. For a tap keep it still; for a swipe, slide further.',
  'edge-miss': 'Nearly! Start the slide right at the edge of the practice phone.',
  'home-miss': 'Nearly! Start the slide on the bar at the very bottom of the practice phone.',
  'double-tap-slow': 'That was one tap. For a double tap, tap twice, a little faster.',
};

export const DEMO_LINE = 'Watch the finger, then do the same.';
export const RING_LINE = 'Start inside the orange outline.';
export const OFF_TRACK_NOTE = 'That went somewhere else. No harm done: find your way back, or start this step again.';
export const WELCOME_BACK_NOTE = 'Welcome back: carrying on where you left off.';
export const PRAISE_LINE = 'Well done!';
export const LESSON_DONE_LINE = 'Lesson complete. Well done!';

/** Every fixed line, for the voice build. */
export const FIXED_LINES: readonly string[] = [
  ...Object.values(MISS_NOTES),
  DEMO_LINE,
  RING_LINE,
  OFF_TRACK_NOTE,
  WELCOME_BACK_NOTE,
  PRAISE_LINE,
  LESSON_DONE_LINE,
];
