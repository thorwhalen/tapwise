/**
 * Platform profiles: what differs between an iPhone and an Android phone, in one place.
 *
 * The simulated apps and the lessons are written once; a profile decides how they look (the back
 * button, the "more" dots) and which gestures do what (which edge swipe goes back, what Back does
 * on an app's first screen). A new profile of an existing family (an Android phone with three
 * buttons at the bottom) reuses that family's lesson wording; how the system's own navigation is
 * drawn and done (the home bar, the edge swipes) is still shared code in `sim/` for now.
 */
import type { Edge, RawGesture } from '../gestures/recognizer';

export type PlatformId = 'ios' | 'android';

/** The gestures the simulated phone understands, after the platform has interpreted a raw one. */
export type MoveGesture =
  | 'tap'
  | 'doubletap'
  | 'swipe-left'
  | 'swipe-right'
  | 'swipe-up'
  | 'swipe-down'
  | 'edge-back'
  | 'home-swipe';

/** Lesson texts can differ per family; every profile belongs to one. */
export type PlatformFamily = 'ios' | 'android';

export interface PlatformProfile {
  id: PlatformId;
  family: PlatformFamily;
  /** how the learner calls their phone */
  name: string;
  /** the choice in Settings */
  label: string;
  /** the glyph on the "more" button */
  moreGlyph: string;
  /** the label of the visible back button, given the title of the screen it returns to */
  backLabel: (previousTitle: string) => string;
  /** an accessible name for the back button */
  backName: string;
  /** edges a back swipe may start from, and the direction it moves in */
  backSwipes: ReadonlyArray<{ edge: Exclude<Edge, null>; dir: 'left' | 'right' }>;
  /** Back on an app's first screen: does nothing (iPhone) or goes to the home screen (Android) */
  backAtRootGoesHome: boolean;
  /** turn a recognised gesture into one the simulated phone acts on */
  interpret: (g: RawGesture | { kind: 'doubletap' }) => MoveGesture | null;
  /** plain-words names, used in lesson text */
  words: {
    backSwipe: string;
    homeSwipe: string;
    homeBar: string;
  };
}

function interpreter(backSwipes: PlatformProfile['backSwipes']) {
  return (g: RawGesture | { kind: 'doubletap' }): MoveGesture | null => {
    switch (g.kind) {
      case 'tap':
        return 'tap';
      case 'doubletap':
        return 'doubletap';
      case 'press':
        return null;
      case 'swipe':
        if (g.edge === 'bottom' && g.dir === 'up') return 'home-swipe';
        if (backSwipes.some((b) => b.edge === g.edge && b.dir === g.dir)) return 'edge-back';
        return `swipe-${g.dir}`;
    }
  };
}

const iosBackSwipes = [{ edge: 'left', dir: 'right' }] as const;
const androidBackSwipes = [
  { edge: 'left', dir: 'right' },
  { edge: 'right', dir: 'left' },
] as const;

export const PLATFORMS: Readonly<Record<PlatformId, PlatformProfile>> = Object.freeze({
  ios: {
    id: 'ios',
    family: 'ios',
    name: 'iPhone',
    label: 'an iPhone',
    moreGlyph: '⋯',
    backLabel: (previous) => `‹ ${previous}`,
    backName: 'Back',
    backSwipes: iosBackSwipes,
    backAtRootGoesHome: false,
    interpret: interpreter(iosBackSwipes),
    words: {
      backSwipe: 'put your finger on the very left edge of the practice phone and slide it to the right',
      homeSwipe: 'put your finger on the bar at the bottom and slide it up',
      homeBar: 'the bar at the bottom',
    },
  },
  android: {
    id: 'android',
    family: 'android',
    name: 'Android phone',
    label: 'an Android phone',
    moreGlyph: '⋮',
    backLabel: () => '←',
    backName: 'Back',
    backSwipes: androidBackSwipes,
    backAtRootGoesHome: true,
    interpret: interpreter(androidBackSwipes),
    words: {
      backSwipe: 'put your finger on the very left or right edge of the practice phone and slide it towards the middle',
      homeSwipe: 'put your finger on the line at the bottom and slide it up',
      homeBar: 'the line at the bottom',
    },
  },
});

export function isPlatformId(x: unknown): x is PlatformId {
  return typeof x === 'string' && Object.prototype.hasOwnProperty.call(PLATFORMS, x);
}

/** The profile that matches the device in hand, from its user agent. */
export function detectPlatform(userAgent: string): PlatformId {
  return /android/i.test(userAgent) ? 'android' : 'ios';
}
