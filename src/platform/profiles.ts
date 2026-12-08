/**
 * Platform profiles: what differs between an iPhone and an Android phone, in one place.
 *
 * The simulated apps and the lessons are written once; a profile decides how they look (the back
 * button, the "more" dots), which gestures do what (which edge swipe goes back), and the phone's
 * own navigation: `nav` says how it is drawn (a home bar with edge swipes, or three buttons at the
 * bottom) and `systemMoves` what it does in each state. A new profile is one entry here: lesson
 * texts use its family's wording unless a text names the profile itself.
 */
import type { Edge, RawGesture } from '../gestures/recognizer';

export type PlatformId = 'ios' | 'android' | 'android-buttons';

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

/**
 * How the phone's own navigation is drawn: a home bar at the bottom with back swipes from the
 * edges (`gestures`), or a bar of three buttons, back, home and recent apps (`buttons`).
 */
export type SystemNav = 'gestures' | 'buttons';

/** The keys of the phone's own controls, on every profile. Keys starting with `@` are zones. */
export const SYSTEM_KEYS = Object.freeze({
  homeBar: '@home',
  edge: '@edge',
  backButton: 'nav:back',
  homeButton: 'nav:home',
});

/** What a system move does to the open app. */
export type SystemEffect = 'home' | 'back' | 'close';

export interface SystemMove {
  gesture: MoveGesture;
  key: string;
  does: SystemEffect;
}

/** What a profile needs to know to say which of its own controls do something right now. */
export interface SystemContext {
  /** an app is open (not the home screen) */
  inApp: boolean;
  /** the open app has a screen to go back to */
  canGoBack: boolean;
  /** a menu is open over the app */
  overlay: boolean;
}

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
  /** how the phone's own navigation is drawn */
  nav: SystemNav;
  /** what the phone's own navigation does in this state */
  systemMoves: (ctx: SystemContext) => SystemMove[];
  /** turn a recognised gesture into one the simulated phone acts on */
  interpret: (g: RawGesture | { kind: 'doubletap' }) => MoveGesture | null;
  /** plain-words names, used in lesson text */
  words: {
    backSwipe: string;
    homeSwipe: string;
    homeBar: string;
  };
}

/** A phone with a home bar: swipe up from it to go home, swipe in from an edge to go back. */
function gestureNav({ backAtRootGoesHome, backClosesMenus }: { backAtRootGoesHome: boolean; backClosesMenus: boolean }) {
  return ({ inApp, canGoBack, overlay }: SystemContext): SystemMove[] => {
    if (!inApp) return [];
    const moves: SystemMove[] = [{ gesture: 'home-swipe', key: SYSTEM_KEYS.homeBar, does: 'home' }];
    if (overlay) {
      if (backClosesMenus) moves.push({ gesture: 'edge-back', key: SYSTEM_KEYS.edge, does: 'close' });
    } else if (canGoBack || backAtRootGoesHome) {
      moves.push({ gesture: 'edge-back', key: SYSTEM_KEYS.edge, does: 'back' });
    }
    return moves;
  };
}

/** A phone with three buttons: Back closes a menu, else goes back (home from an app's first screen). */
function buttonNav({ inApp, overlay }: SystemContext): SystemMove[] {
  if (!inApp) return [];
  return [
    { gesture: 'tap', key: SYSTEM_KEYS.homeButton, does: 'home' },
    { gesture: 'tap', key: SYSTEM_KEYS.backButton, does: overlay ? 'close' : 'back' },
  ];
}

function interpreter(backSwipes: PlatformProfile['backSwipes'], { homeSwipe = true } = {}) {
  return (g: RawGesture | { kind: 'doubletap' }): MoveGesture | null => {
    switch (g.kind) {
      case 'tap':
        return 'tap';
      case 'doubletap':
        return 'doubletap';
      case 'press':
        // a touch held a little long is still meant as a tap (slow fingers rest before lifting)
        return 'tap';
      case 'swipe':
        if (homeSwipe && g.edge === 'bottom' && g.dir === 'up') return 'home-swipe';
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
    nav: 'gestures',
    systemMoves: gestureNav({ backAtRootGoesHome: false, backClosesMenus: false }),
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
    nav: 'gestures',
    systemMoves: gestureNav({ backAtRootGoesHome: true, backClosesMenus: true }),
    interpret: interpreter(androidBackSwipes),
    words: {
      backSwipe: 'put your finger on the very left or right edge of the practice phone and slide it towards the middle',
      homeSwipe: 'put your finger on the line at the bottom and slide it up',
      homeBar: 'the line at the bottom',
    },
  },
  'android-buttons': {
    id: 'android-buttons',
    family: 'android',
    name: 'Android phone',
    label: 'an Android phone with three buttons at the bottom',
    moreGlyph: '⋮',
    backLabel: () => '←',
    backName: 'Back',
    backSwipes: [],
    nav: 'buttons',
    systemMoves: buttonNav,
    interpret: interpreter([], { homeSwipe: false }),
    words: {
      backSwipe: 'tap the Back button at the bottom of the practice phone, the triangle pointing left ◀',
      homeSwipe: 'tap the Home button at the bottom of the practice phone, the circle in the middle',
      homeBar: 'the buttons at the bottom',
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
