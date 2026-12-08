// The built-in apps and lessons: valid against their schemas, internally consistent, and every
// lesson can be finished on both platforms by the moves the practice phone offers.
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { APPS } from '../src/sim/apps';
import { AppSchema } from '../src/sim/schema';
import { apply, makePhone, movesFrom, openAt, HOME, reached, solve, type Goal, type SimState } from '../src/sim/state';
import { LESSONS } from '../src/lessons/builtin';
import { say } from '../src/lessons/say';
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

  it.each(APPS.map((a) => [a.id, a] as const))('%s only links to screens it has', (_, app) => {
    const ids = new Set(app.screens.map((s) => s.id));
    const linked = [
      app.start,
      ...(app.tabBar?.tabs ?? []).map((t) => t.screen),
      ...(app.drawer ?? []).map((t) => t.screen),
      ...Object.values(app.topTabs ?? {}).flatMap((g) => g.map((t) => t.screen)),
      ...app.screens.flatMap((s) => [
        ...(s.more ?? []).flatMap((m) => (m.screen ? [m.screen] : [])),
        ...(s.body ?? []).flatMap((b) => (b.kind === 'row' ? [b.to] : [])),
      ]),
    ];
    expect(linked.filter((s) => !ids.has(s))).toEqual([]);
    for (const s of app.screens) if (s.topTabs) expect(app.topTabs?.[s.topTabs]).toBeDefined();
    for (const s of app.screens) if (s.menu) expect(app.drawer?.length).toBeGreaterThan(0);
    expect(new Set(app.screens.map((s) => s.id)).size).toBe(app.screens.length);
  });

  it('gives every app a unique id', () => {
    expect(new Set(APPS.map((a) => a.id)).size).toBe(APPS.length);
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
