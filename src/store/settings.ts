/**
 * The learner's settings and progress, read and written through a `KeyValueStore`.
 */
import type { KeyValueStore } from './kv';
import { detectPlatform, isPlatformId, type PlatformId } from '../platform/profiles';

export const TEXT_SIZES = ['large', 'larger', 'largest'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export interface Settings {
  platform: PlatformId;
  textSize: TextSize;
  /** read each instruction aloud as it appears, without a tap (off unless the learner turns it on) */
  autoRead: boolean;
}

export function defaultSettings(userAgent: string): Settings {
  return { platform: detectPlatform(userAgent), textSize: 'large', autoRead: false };
}

export function loadSettings(store: KeyValueStore, userAgent: string): Settings {
  const saved = store.get<Partial<Settings>>('settings') ?? {};
  const defaults = defaultSettings(userAgent);
  return {
    platform: isPlatformId(saved.platform) ? saved.platform : defaults.platform,
    textSize: TEXT_SIZES.includes(saved.textSize as TextSize) ? (saved.textSize as TextSize) : defaults.textSize,
    autoRead: typeof saved.autoRead === 'boolean' ? saved.autoRead : defaults.autoRead,
  };
}

export function saveSettings(store: KeyValueStore, settings: Settings): void {
  store.set('settings', settings);
}

/** Ids of the lessons finished at least once. */
export function loadDone(store: KeyValueStore): string[] {
  const saved = store.get<unknown>('done');
  return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : [];
}

export function markDone(store: KeyValueStore, lessonId: string): string[] {
  const done = loadDone(store);
  const next = done.includes(lessonId) ? done : [...done, lessonId];
  store.set('done', next);
  return next;
}

export function resetDone(store: KeyValueStore): void {
  store.delete('done');
}

/** Where the learner is in a lesson: kept when they leave, so they can carry on later. */
export interface LessonPlace {
  exercise: number;
  step: number;
  /** how many steps the lesson had when the place was kept: a changed lesson starts again */
  of?: number;
}

export function loadPlace(store: KeyValueStore, lessonId: string): LessonPlace | null {
  const saved = store.get<Partial<LessonPlace>>(`place:${lessonId}`);
  return saved && Number.isInteger(saved.exercise) && Number.isInteger(saved.step)
    ? { exercise: saved.exercise!, step: saved.step!, of: saved.of }
    : null;
}

export function savePlace(store: KeyValueStore, lessonId: string, place: LessonPlace | null): void {
  if (place) store.set(`place:${lessonId}`, place);
  else store.delete(`place:${lessonId}`);
}
