/**
 * A catalogue: the practice phone's apps and the lessons that use them, as one value the app is
 * given (not one it imports). The built-in catalogue (`builtInCatalogue`) is made in `main.tsx`; tests, a teacher's own
 * exercises or another language make their own with `makeCatalogue`.
 *
 * Lessons are checked against the phone when the catalogue is made (every starting app and screen
 * exists, ids are unique), so a broken pack fails at once with a message that names the problem,
 * not halfway through a lesson. The shape of untrusted data (a pack loaded from a file) is a
 * separate check: run it through the zod schemas in `schema.ts` first.
 */
import { makePhone, type Phone } from '../sim/state';
import type { App } from '../sim/schema';
import type { Lesson } from './schema';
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

export function makeCatalogue({ apps, lessons }: { apps: readonly App[]; lessons: readonly Lesson[] }): Catalogue {
  const phone = makePhone(apps);
  const appIds = new Set(apps.map((a) => a.id));
  const index = new Map<string, number>();

  lessons.forEach((lesson, i) => {
    if (index.has(lesson.id)) throw new CatalogueError(`two lessons have the id "${lesson.id}"`);
    index.set(lesson.id, i);
    lesson.exercises.forEach((exercise, e) => {
      const { app, stack } = exercise.start;
      const where = `lesson "${lesson.id}", exercise ${e + 1}`;
      if (!app) return;
      if (!appIds.has(app)) throw new CatalogueError(`${where} starts in app "${app}", which is not on the phone`);
      for (const screen of stack ?? []) {
        if (!phone.app(app).screens.some((s) => s.id === screen)) {
          throw new CatalogueError(`${where} starts on screen "${screen}", which app "${app}" does not have`);
        }
      }
    });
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

/** The apps and lessons that ship with tapwise. */
export function builtInCatalogue(): Catalogue {
  return makeCatalogue({ apps: APPS, lessons: LESSONS });
}
