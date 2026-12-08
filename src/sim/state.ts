/**
 * The simulated phone's state, what each gesture does to it, and how to find the way to a goal.
 *
 * Everything here is pure data and functions, so it runs the same in the browser and in tests.
 *
 * - `SimState` is where the phone is: which app is open, the stack of screens inside it, an open
 *   menu, which photo is showing.
 * - `movesFrom(state)` lists every gesture that does something right now, each with the element it
 *   is done on (its `key`) and the `Action` it causes. It is the one source of truth for "what does
 *   this gesture do here": the renderer routes a gesture by looking it up here, the coach finds the
 *   next move to demonstrate from here, and the solver searches with it.
 * - `apply(state, action)` is the reducer.
 * - `solve(state, goal)` finds the shortest sequence of moves that reaches a goal (breadth-first).
 */
import type { App, Screen } from './schema';
import type { MoveGesture, PlatformProfile } from '../platform/profiles';

export interface SimState {
  /** the open app, or null on the home screen */
  app: string | null;
  /** screens of the open app, first opened first; the last one is showing */
  stack: readonly string[];
  overlay: 'drawer' | 'more' | null;
  /** index of the photo showing, per photo strip */
  photo: Readonly<Record<string, number>>;
  /** ids of the photos the learner has liked */
  liked: readonly string[];
  /** the last "more" menu item chosen */
  chose: string | null;
}

export const HOME: SimState = Object.freeze({
  app: null,
  stack: [],
  overlay: null,
  photo: {},
  liked: [],
  chose: null,
});

export type Action =
  | { type: 'open'; app: string }
  | { type: 'home' }
  | { type: 'back' }
  | { type: 'push'; screen: string }
  /** go to a top-level section (a tab, a side-menu entry): it replaces the whole stack */
  | { type: 'section'; screen: string }
  /** go to a sibling under a top tab: it replaces the showing screen */
  | { type: 'sibling'; screen: string }
  | { type: 'overlay'; overlay: 'drawer' | 'more' }
  | { type: 'close' }
  | { type: 'choose'; item: string; screen?: string }
  | { type: 'photo'; strip: string; index: number }
  | { type: 'like'; photo: string };

export interface Move {
  gesture: MoveGesture;
  /** the element the gesture is done on (its `data-key`); keys starting with `@` are zones */
  key: string;
  action: Action;
  /** done with the phone's own navigation (a home bar, an edge swipe, the buttons at the bottom) */
  system?: true;
}

/** The apps installed on the simulated phone, with fast lookups. */
export interface Phone {
  apps: readonly App[];
  app(id: string): App;
  screen(app: string, screen: string): Screen;
}

export function makePhone(apps: readonly App[]): Phone {
  const byId = new Map(apps.map((a) => [a.id, a]));
  const screens = new Map(apps.flatMap((a) => a.screens.map((s) => [`${a.id}/${s.id}`, s] as const)));
  return {
    apps,
    app(id) {
      const a = byId.get(id);
      if (!a) throw new Error(`no app "${id}" on this phone (have: ${[...byId.keys()].join(', ')})`);
      return a;
    },
    screen(app, screen) {
      const s = screens.get(`${app}/${screen}`);
      if (!s) throw new Error(`no screen "${screen}" in app "${app}"`);
      return s;
    },
  };
}

/** A state with an app open at a given stack of screens (the first is the app's start by default). */
export function openAt(app: string, ...stack: string[]): SimState {
  return { ...HOME, app, stack };
}

export function apply(state: SimState, action: Action, phone: Phone): SimState {
  const top = state.stack[state.stack.length - 1];
  switch (action.type) {
    case 'open':
      return { ...state, app: action.app, stack: [phone.app(action.app).start], overlay: null };
    case 'home':
      return { ...state, app: null, stack: [], overlay: null };
    case 'back':
      if (state.stack.length > 1) return { ...state, stack: state.stack.slice(0, -1), overlay: null };
      return { ...state, app: null, stack: [], overlay: null };
    case 'push':
      return { ...state, stack: [...state.stack, action.screen], overlay: null };
    case 'section':
      return { ...state, stack: [action.screen], overlay: null };
    case 'sibling':
      return top === undefined ? state : { ...state, stack: [...state.stack.slice(0, -1), action.screen] };
    case 'overlay':
      return { ...state, overlay: action.overlay };
    case 'close':
      return { ...state, overlay: null };
    case 'choose': {
      const closed = { ...state, overlay: null, chose: action.item };
      return action.screen ? { ...closed, stack: [...state.stack, action.screen] } : closed;
    }
    case 'photo':
      return { ...state, photo: { ...state.photo, [action.strip]: action.index } };
    case 'like':
      return state.liked.includes(action.photo) ? state : { ...state, liked: [...state.liked, action.photo] };
  }
}

/** The screen showing, or null on the home screen. */
export function currentScreen(state: SimState, phone: Phone): Screen | null {
  const top = state.stack[state.stack.length - 1];
  return state.app && top ? phone.screen(state.app, top) : null;
}

/**
 * The move the phone's own Back does here (a back swipe, or the Back button at the bottom), if
 * any: what a real phone's Back button maps to while practising.
 */
export function systemBackMove(moves: readonly Move[]): Move | undefined {
  return moves.find((m) => m.system && (m.action.type === 'back' || m.action.type === 'close'));
}

/**
 * Every gesture that does something in this state: the app's own moves first, then the phone's
 * own navigation. The order matters: the solver prefers earlier moves among equally short ways,
 * so the coach shows the on-screen Back button where the hints talk about it.
 */
export function movesFrom(state: SimState, phone: Phone, platform: PlatformProfile): Move[] {
  if (!state.app) {
    return phone.apps.map((a) => ({ gesture: 'tap', key: `app:${a.id}`, action: { type: 'open', app: a.id } }));
  }
  const system: Move[] = platform
    .systemMoves({ inApp: true, canGoBack: state.stack.length > 1, overlay: state.overlay !== null })
    .map((m) => ({ gesture: m.gesture, key: m.key, action: { type: m.does }, system: true }));
  return [...appMoves(state, phone), ...system];
}

/** What the open app itself offers (not the phone's own navigation). */
function appMoves(state: SimState, phone: Phone): Move[] {
  const app = phone.app(state.app!);
  const screen = currentScreen(state, phone)!;
  const canGoBack = state.stack.length > 1;
  const moves: Move[] = [];

  if (state.overlay === 'drawer') {
    for (const link of app.drawer ?? []) {
      moves.push({ gesture: 'tap', key: `drawer:${link.screen}`, action: { type: 'section', screen: link.screen } });
    }
    moves.push({ gesture: 'tap', key: 'scrim', action: { type: 'close' } });
    moves.push({ gesture: 'swipe-left', key: 'drawer', action: { type: 'close' } });
    return moves;
  }
  if (state.overlay === 'more') {
    for (const item of screen.more ?? []) {
      moves.push({ gesture: 'tap', key: `item:${item.id}`, action: { type: 'choose', item: item.id, screen: item.screen } });
    }
    moves.push({ gesture: 'tap', key: 'scrim', action: { type: 'close' } });
    return moves;
  }

  if (canGoBack && screen.back !== 'hidden') {
    moves.push({ gesture: 'tap', key: 'back', action: { type: 'back' } });
  }
  if (screen.menu && app.drawer?.length) {
    moves.push({ gesture: 'tap', key: 'menu', action: { type: 'overlay', overlay: 'drawer' } });
  }
  if (screen.more?.length) {
    moves.push({ gesture: 'tap', key: 'more', action: { type: 'overlay', overlay: 'more' } });
  }
  for (const tab of app.tabBar?.tabs ?? []) {
    if (!(state.stack.length === 1 && state.stack[0] === tab.screen)) {
      moves.push({ gesture: 'tap', key: `tab:${tab.screen}`, action: { type: 'section', screen: tab.screen } });
    }
  }
  if (screen.topTabs) {
    for (const tab of app.topTabs?.[screen.topTabs] ?? []) {
      if (tab.screen !== screen.id) {
        moves.push({ gesture: 'tap', key: `toptab:${tab.screen}`, action: { type: 'sibling', screen: tab.screen } });
      }
    }
  }
  for (const block of screen.body ?? []) {
    if (block.kind === 'row') {
      moves.push({ gesture: 'tap', key: `row:${block.to}`, action: { type: 'push', screen: block.to } });
    } else if (block.kind === 'photos') {
      const index = state.photo[block.id] ?? 0;
      const key = `photos:${block.id}`;
      if (index < block.photos.length - 1) {
        moves.push({ gesture: 'swipe-left', key, action: { type: 'photo', strip: block.id, index: index + 1 } });
      }
      if (index > 0) {
        moves.push({ gesture: 'swipe-right', key, action: { type: 'photo', strip: block.id, index: index - 1 } });
      }
      moves.push({ gesture: 'doubletap', key, action: { type: 'like', photo: block.photos[index].id } });
    }
  }
  return moves;
}

/** What a step asks the learner to reach. */
export type Goal =
  | { kind: 'at'; app: string | null; screen?: string }
  | { kind: 'overlay'; overlay: 'drawer' | 'more' }
  | { kind: 'chose'; item: string }
  | { kind: 'liked'; photo: string }
  | { kind: 'photo'; strip: string; index: number };

export function reached(state: SimState, goal: Goal): boolean {
  switch (goal.kind) {
    case 'at':
      if (goal.app === null) return state.app === null;
      return (
        state.app === goal.app &&
        state.overlay === null &&
        (goal.screen === undefined || state.stack[state.stack.length - 1] === goal.screen)
      );
    case 'overlay':
      return state.overlay === goal.overlay;
    case 'chose':
      return state.chose === goal.item;
    case 'liked':
      return state.liked.includes(goal.photo);
    case 'photo':
      return (state.photo[goal.strip] ?? 0) === goal.index;
  }
}

/**
 * The shortest list of moves from `state` to `goal`, or null if it cannot be reached within
 * `maxDepth` moves. Breadth-first over states; the phone's state space is small.
 */
export function solve(
  state: SimState,
  goal: Goal,
  phone: Phone,
  platform: PlatformProfile,
  { maxDepth = 10 }: { maxDepth?: number } = {},
): Move[] | null {
  if (reached(state, goal)) return [];
  const seen = new Set([JSON.stringify(state)]);
  let frontier: Array<{ state: SimState; path: Move[] }> = [{ state, path: [] }];
  for (let depth = 0; depth < maxDepth && frontier.length; depth++) {
    const next: typeof frontier = [];
    for (const node of frontier) {
      for (const move of movesFrom(node.state, phone, platform)) {
        const s = apply(node.state, move.action, phone);
        const k = JSON.stringify(s);
        if (seen.has(k)) continue;
        seen.add(k);
        const path = [...node.path, move];
        if (reached(s, goal)) return path;
        next.push({ state: s, path });
      }
    }
    frontier = next;
  }
  return null;
}
