// The built-in apps and lessons: valid against their schemas, internally consistent, and every
// lesson can be finished on both platforms by the moves the practice phone offers.
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { APPS } from '../src/sim/apps';
import { AppSchema } from '../src/sim/schema';
import { apply, makePhone, movesFrom, openAt, HOME, reached, solve, systemBackMove, type Goal, type SimState } from '../src/sim/state';
import { LESSONS } from '../src/lessons/builtin';
import { say } from '../src/lessons/say';
import { makeCatalogue } from '../src/lessons/catalogue';
import { GoalSchema, LessonSchema } from '../src/lessons/schema';
import { PLATFORMS } from '../src/platform/profiles';

// The lesson schema's goal and the simulator's goal must stay the same type.
const _goalsAgree: Goal = {} as z.infer<typeof GoalSchema>;
void _goalsAgree;

const phone = makePhone(APPS);
const platforms = Object.values(PLATFORMS);

describe('apps', () => {
  it.each(APPS.map((a) => [a.id, a] as const))('%s matches the schema', (_, app) => {
    expect(() => AppSchema.parse(app)).not.toThrow();
  });

  it('hold together: unique ids, links that lead somewhere, lessons reachable on every platform', () => {
    expect(() => makeCatalogue({ apps: APPS, lessons: LESSONS }, { platforms })).not.toThrow();
  });
});

function startOf(start: { app: string | null; stack?: string[] }): SimState {
  if (!start.app) return HOME;
  return openAt(start.app, ...(start.stack ?? [phone.app(start.app).start]));
}

describe('lessons', () => {
  it.each(LESSONS.map((l) => [l.id, l] as const))('%s matches the schema', (_, lesson) => {
    expect(() => LessonSchema.parse(lesson)).not.toThrow();
  });

  it('gives every lesson a unique id', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  });

  for (const platform of platforms) {
    it.each(LESSONS.map((l) => [l.id, l] as const))(`%s can be finished on ${platform.id}`, (_, lesson) => {
      for (const exercise of lesson.exercises) {
        let state = startOf(exercise.start);
        for (const step of exercise.steps) {
          expect(reached(state, step.goal), `"${say(step.say, platform)}" is already done at its start`).toBe(false);
          const path = solve(state, step.goal, phone, platform);
          expect(path, `no way to "${say(step.say, platform)}"`).not.toBeNull();
          for (const move of path!) state = apply(state, move.action, phone);
          expect(reached(state, step.goal)).toBe(true);
        }
      }
    });

    it.each(LESSONS.map((l) => [l.id, l] as const))(`%s fills every placeholder on ${platform.id}`, (_, lesson) => {
      const texts = lesson.exercises.flatMap((e) => e.steps.flatMap((s) => [s.say, ...s.hints]));
      for (const t of texts) expect(say(t, platform)).not.toMatch(/[{}]/);
    });
  }
});

describe('the practice phone', () => {
  const ios = PLATFORMS.ios;
  const android = PLATFORMS.android;

  it('opens an app from the home screen with a tap', () => {
    const tap = movesFrom(HOME, phone, ios).find((m) => m.key === 'app:messages');
    expect(tap?.gesture).toBe('tap');
    expect(apply(HOME, tap!.action, phone)).toMatchObject({ app: 'messages', stack: ['inbox'] });
  });

  it('goes back with an edge swipe even when the screen hides its back button', () => {
    const s = openAt('photos', 'albums', 'holiday');
    const moves = movesFrom(s, phone, ios);
    expect(moves.some((m) => m.key === 'back')).toBe(false);
    const swipe = moves.find((m) => m.gesture === 'edge-back');
    expect(apply(s, swipe!.action, phone).stack).toEqual(['albums']);
  });

  it('does nothing on back at an app’s first screen on an iPhone, and goes home on Android', () => {
    const s = openAt('music', 'listen');
    expect(movesFrom(s, phone, ios).some((m) => m.gesture === 'edge-back')).toBe(false);
    const back = movesFrom(s, phone, android).find((m) => m.gesture === 'edge-back');
    expect(apply(s, back!.action, phone).app).toBeNull();
  });

  it('keeps a menu modal: only its items, the backdrop and the home swipe work', () => {
    const s = { ...openAt('news', 'top'), overlay: 'drawer' as const };
    const keys = movesFrom(s, phone, ios).map((m) => m.key);
    expect(keys).toEqual(expect.arrayContaining(['drawer:news-settings', 'scrim', 'drawer', '@home']));
    expect(keys).not.toContain('toptab:sport');
  });

  it('finds the shortest way, through menus', () => {
    const path = solve(openAt('news', 'top'), { kind: 'at', app: 'news', screen: 'news-settings' }, phone, ios);
    expect(path?.map((m) => m.key)).toEqual(['menu', 'drawer:news-settings']);
  });

  it('cannot reach a screen that does not exist', () => {
    expect(solve(HOME, { kind: 'at', app: 'music', screen: 'nowhere' }, phone, ios, { maxDepth: 4 })).toBeNull();
  });
});

describe('a phone with three buttons', () => {
  const buttons = PLATFORMS['android-buttons'];
  const inChat = openAt('messages', 'inbox', 'chat-sam');

  it('goes back and home with taps on its own buttons, and offers no swipes for them', () => {
    const moves = movesFrom(inChat, phone, buttons);
    expect(moves.find((m) => m.key === 'nav:back')).toMatchObject({ gesture: 'tap', action: { type: 'back' } });
    expect(moves.find((m) => m.key === 'nav:home')).toMatchObject({ gesture: 'tap', action: { type: 'home' } });
    expect(moves.some((m) => m.gesture === 'edge-back' || m.gesture === 'home-swipe')).toBe(false);
  });

  it('closes an open menu with Back, and leaves the app from its first screen', () => {
    const menuOpen = { ...inChat, overlay: 'more' as const };
    expect(systemBackMove(movesFrom(menuOpen, phone, buttons))?.action).toEqual({ type: 'close' });
    const root = openAt('messages', 'inbox');
    expect(apply(root, systemBackMove(movesFrom(root, phone, buttons))!.action, phone).app).toBeNull();
  });

  it('reads swipes from the edges as ordinary swipes', () => {
    const swipe = (edge: 'left' | 'bottom', dir: 'right' | 'up') => ({ kind: 'swipe', at: { x: 0, y: 0, t: 0 }, dir, distance: 100, edge }) as const;
    expect(buttons.interpret(swipe('left', 'right'))).toBe('swipe-right');
    expect(buttons.interpret(swipe('bottom', 'up'))).toBe('swipe-up');
  });

  it('never tells the learner to swipe from an edge or the bottom', () => {
    for (const lesson of LESSONS) {
      const texts = [lesson.title, lesson.summary, ...lesson.exercises.flatMap((e) => e.steps.flatMap((s) => [s.say, ...s.hints]))];
      for (const t of texts) expect(say(t, buttons)).not.toMatch(/\bedge\b|slide (it )?up from|slide up towards|without a button|no Back button(?! on the screen)/i);
    }
  });

  it('shows the Back button on the screen before the one at the bottom, where both work', () => {
    for (const p of Object.values(PLATFORMS)) {
      expect(solve(inChat, { kind: 'at', app: 'messages', screen: 'inbox' }, phone, p)?.[0].key, p.id).toBe('back');
    }
  });

  it('on an Android phone, a back swipe closes an open menu, as Back does', () => {
    const menuOpen = { ...inChat, overlay: 'more' as const };
    expect(systemBackMove(movesFrom(menuOpen, phone, PLATFORMS.android))?.action).toEqual({ type: 'close' });
    expect(systemBackMove(movesFrom(menuOpen, phone, PLATFORMS.ios))).toBeUndefined();
  });

  it('a system Back maps to the back swipe on gesture phones', () => {
    expect(systemBackMove(movesFrom(inChat, phone, PLATFORMS.ios))?.key).toBe('@edge');
  });
});

describe('lesson texts', () => {
  it('name only platform families and profiles', () => {
    const allowed = new Set<string>(['ios', 'android', 'gestures', 'buttons', ...Object.keys(PLATFORMS)]);
    for (const lesson of LESSONS) {
      const texts = [lesson.title, lesson.summary, ...lesson.exercises.flatMap((e) => e.steps.flatMap((s) => [s.say, ...s.hints]))];
      for (const t of texts) if (typeof t !== 'string') for (const k of Object.keys(t)) expect(allowed.has(k), k).toBe(true);
    }
  });
});

describe('the text schema', () => {
  it('refuses a variant key it does not know, such as a typo', async () => {
    const { TextSchema } = await import('../src/lessons/schema');
    expect(() => TextSchema.parse({ ios: 'a', android: 'b', buttons: 'c' })).not.toThrow();
    expect(() => TextSchema.parse({ ios: 'a', android: 'b', 'andriod-buttons': 'c' })).toThrow();
  });
});
