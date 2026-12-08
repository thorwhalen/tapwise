/**
 * What tapwise says aloud: the text a voice speaks for a line shown on screen, and the full list of
 * fixed lines (every lesson's tasks and hints on every platform, and the coach's own lines), which
 * the voice build pre-renders (`scripts/voice/`).
 *
 * Spoken text is the shown text without the symbols drawn for buttons (⋯, ⋮, ◀, ‹, ←, ☰): the words
 * around them already name the button, and a voice would read the symbol's Unicode name or skip it
 * unpredictably. The spoken text is also the key a pre-rendered clip is found by, so the build and
 * the app must compute it the same way: both use `spokenText`.
 */
import type { Catalogue } from '../lessons/catalogue';
import { say } from '../lessons/say';
import type { Text } from '../lessons/schema';
import type { PlatformProfile } from '../platform/profiles';
import { FIXED_LINES } from '../coach/lines';

const BUTTON_SYMBOLS = /[⋯⋮◀‹←☰]/gu;

/** The text to speak for a line shown on screen. */
export function spokenText(shown: string): string {
  return shown
    .replace(BUTTON_SYMBOLS, '')
    .replace(/\s+([,.;:!?)])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Every line tapwise speaks that is known before it runs, as spoken text, sorted, without repeats:
 * each lesson's title, tasks and hints on each platform, the hint lines the coach adds, and the
 * coach's own lines.
 */
export function fixedPhrases(catalogue: Pick<Catalogue, 'lessons'>, platforms: readonly PlatformProfile[]): string[] {
  const shown: string[] = [...FIXED_LINES];
  for (const platform of platforms) {
    const text = (t: Text) => say(t, platform);
    for (const lesson of catalogue.lessons) {
      for (const exercise of lesson.exercises) {
        for (const step of exercise.steps) {
          shown.push(text(step.say), ...step.hints.map(text));
        }
      }
    }
  }
  return [...new Set(shown.map(spokenText).filter(Boolean))].sort();
}
