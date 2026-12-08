/**
 * A catalogue: the practice phone's apps and the lessons that use them, as one value the app is
 * given (not one it imports). The built-in catalogue (`builtInCatalogue`) is made in `main.tsx`;
 * tests, a teacher's own exercises or another language make their own with `makeCatalogue`.
 *
 * `makeCatalogue` checks that the content holds together, and fails at once with a
 * `CatalogueError` that names the problem, rather than halfway through a lesson:
 * - the phone: unique app and screen ids, and every link (start, tabs, menus, rows) leads to a
 *   screen the app has;
 * - the lessons: unique ids, and every lesson starts in an app and on screens that exist;
 * - with `platforms`: every step of every lesson can be reached, on each of those platforms, from
 *   where the step before left the phone. This runs the solver for every step, so the built-in
 *   catalogue skips it at start-up (its tests run it); a pack loaded from a file should not.
 *
 * The shape of untrusted data (a pack loaded from a file) is a separate check: run it through the
 * zod schemas in `schema.ts` and `../sim/schema.ts` first.
 */
import { apply, HOME, makePhone, openAt, reached, solve, type Phone, type SimState } from '../sim/state';
import type { App } from '../sim/schema';
import type { PlatformProfile } from '../platform/profiles';
import type { Exercise, Lesson } from './schema';
import { APPS } from '../sim/apps';
import { LESSONS } from './builtin';

export interface Catalogue {
  phone: Phone;
  lessons: readonly Lesson[];
  /** the lesson with this id, if any */
  lesson(id: string): Lesson | undefined;
  /** the lesson after this one, in catalogue order */
  next(id: string): Lesson | undefined;
}

export class CatalogueError extends Error {
  override name = 'CatalogueError';
}

/** Where an exercise puts the phone when it starts. */
export function exerciseStart(exercise: Exercise, phone: Phone): SimState {
  const { app, stack } = exercise.start;
  return app ? openAt(app, ...(stack ?? [phone.app(app).start])) : HOME;
}

/**
 * Where the phone is when a step begins: the exercise's start, then the shortest way through the
 * steps before it. Used to carry on a lesson where the learner left it.
 */
export function stepStart(exercise: Exercise, step: number, phone: Phone, platform: PlatformProfile): SimState {
  let state = exerciseStart(exercise, phone);
  for (const s of exercise.steps.slice(0, step)) {
    for (const move of solve(state, s.goal, phone, platform) ?? []) state = apply(state, move.action, phone);
  }
  return state;
}

function checkApps(apps: readonly App[]): void {
  const seen = new Set<string>();
  for (const app of apps) {
    if (seen.has(app.id)) throw new CatalogueError(`two apps have the id "${app.id}"`);
    seen.add(app.id);
    const ids = new Set<string>();
    for (const s of app.screens) {
      if (ids.has(s.id)) throw new CatalogueError(`app "${app.id}" has two screens with the id "${s.id}"`);
      ids.add(s.id);
    }
    const links: Array<[string, string]> = [
      ['its start', app.start],
      ...(app.tabBar?.tabs ?? []).map((t): [string, string] => ['a bottom tab', t.screen]),
      ...(app.drawer ?? []).map((t): [string, string] => ['its menu', t.screen]),
      ...Object.values(app.topTabs ?? {}).flatMap((g) => g.map((t): [string, string] => ['a top tab', t.screen])),
      ...app.screens.flatMap((s) => [
        ...(s.more ?? []).flatMap((m): Array<[string, string]> => (m.screen ? [[`screen "${s.id}"'s "more" menu`, m.screen]] : [])),
        ...(s.body ?? []).flatMap((b): Array<[string, string]> => (b.kind === 'row' ? [[`a row on screen "${s.id}"`, b.to]] : [])),
      ]),
    ];
    for (const [from, to] of links) {
      if (!ids.has(to)) throw new CatalogueError(`in app "${app.id}", ${from} leads to screen "${to}", which it does not have`);
    }
    for (const s of app.screens) {
      if (s.topTabs && !app.topTabs?.[s.topTabs]) {
        throw new CatalogueError(`in app "${app.id}", screen "${s.id}" shows top tabs "${s.topTabs}", which the app does not define`);
      }
      if (s.menu && !app.drawer?.length) {
        throw new CatalogueError(`in app "${app.id}", screen "${s.id}" has a menu button but the app has no menu`);
      }
    }
  }
}

function checkStart(exercise: Exercise, phone: Phone, where: string): void {
  const { app, stack } = exercise.start;
  if (!app) {
    if (stack?.length) throw new CatalogueError(`${where} starts on the home screen but lists screens to open`);
    return;
  }
  if (!phone.apps.some((a) => a.id === app)) throw new CatalogueError(`${where} starts in app "${app}", which is not on the phone`);
  if (stack && stack.length === 0) throw new CatalogueError(`${where} starts in app "${app}" with no screen open`);
  for (const screen of stack ?? []) {
    if (!phone.app(app).screens.some((s) => s.id === screen)) {
      throw new CatalogueError(`${where} starts on screen "${screen}", which app "${app}" does not have`);
    }
  }
}

function checkReachable(lesson: Lesson, phone: Phone, platform: PlatformProfile): void {
  lesson.exercises.forEach((exercise, e) => {
    let state = exerciseStart(exercise, phone);
    exercise.steps.forEach((step, s) => {
      if (reached(state, step.goal)) return; // already there: the coach skips the step
      const path = solve(state, step.goal, phone, platform);
      if (!path) {
        throw new CatalogueError(
          `lesson "${lesson.id}", exercise ${e + 1}, step ${s + 1} cannot be reached on ${platform.label} ` +
            `(goal ${JSON.stringify(step.goal)})`,
        );
      }
      for (const move of path) state = apply(state, move.action, phone);
    });
  });
}

export function makeCatalogue(
  { apps, lessons }: { apps: readonly App[]; lessons: readonly Lesson[] },
  { platforms = [] }: { platforms?: readonly PlatformProfile[] } = {},
): Catalogue {
  checkApps(apps);
  const phone = makePhone(apps);
  const index = new Map<string, number>();

  lessons.forEach((lesson, i) => {
    if (index.has(lesson.id)) throw new CatalogueError(`two lessons have the id "${lesson.id}"`);
    index.set(lesson.id, i);
    lesson.exercises.forEach((exercise, e) => checkStart(exercise, phone, `lesson "${lesson.id}", exercise ${e + 1}`));
    for (const platform of platforms) checkReachable(lesson, phone, platform);
  });

  return {
    phone,
    lessons,
    lesson: (id) => {
      const i = index.get(id);
      return i === undefined ? undefined : lessons[i];
    },
    next: (id) => {
      const i = index.get(id);
      return i === undefined ? undefined : lessons[i + 1];
    },
  };
}

/** The apps and lessons that ship with tapwise (checked by the tests, not at start-up). */
export function builtInCatalogue(): Catalogue {
  return makeCatalogue({ apps: APPS, lessons: LESSONS });
}
