// A catalogue is made from apps and lessons, checks that the lessons fit the phone, and answers
// the app's lookups; the built-in one is the default the app starts with.
import { describe, expect, it } from 'vitest';
import { builtInCatalogue, CatalogueError, makeCatalogue } from '../src/lessons/catalogue';
import type { Lesson } from '../src/lessons/schema';
import type { App } from '../src/sim/schema';
import { HOME, solve } from '../src/sim/state';
import { PLATFORMS } from '../src/platform/profiles';

const notes: App = {
  id: 'notes',
  name: 'Notes',
  icon: 'mail',
  colour: '#333333',
  start: 'list',
  screens: [
    { id: 'list', title: 'Notes', body: [{ kind: 'row', label: 'Shopping', to: 'shopping' }] },
    { id: 'shopping', title: 'Shopping', body: [{ kind: 'text', text: 'Bread, milk' }] },
  ],
};

const lesson = (id: string, start: Lesson['exercises'][number]['start']): Lesson => ({
  id,
  title: id,
  summary: id,
  exercises: [
    { start, steps: [{ say: 'Open the shopping note.', goal: { kind: 'at', app: 'notes', screen: 'shopping' }, hints: ['Tap it.'] }] },
  ],
});

describe('makeCatalogue', () => {
  it('runs a small catalogue of its own, separate from the built-in one', () => {
    const c = makeCatalogue({ apps: [notes], lessons: [lesson('one', { app: null }), lesson('two', { app: 'notes' })] });
    expect(c.lessons.map((l) => l.id)).toEqual(['one', 'two']);
    expect(c.lesson('two')?.id).toBe('two');
    expect(c.lesson('missing')).toBeUndefined();
    expect(c.next('one')?.id).toBe('two');
    expect(c.next('two')).toBeUndefined();
    expect(c.phone.apps.map((a) => a.id)).toEqual(['notes']);
    const goal = c.lessons[0].exercises[0].steps[0].goal;
    expect(solve(HOME, goal, c.phone, PLATFORMS.ios)?.length).toBe(2);
  });

  it('refuses two lessons with the same id', () => {
    expect(() => makeCatalogue({ apps: [notes], lessons: [lesson('one', { app: null }), lesson('one', { app: null })] })).toThrow(
      /two lessons have the id "one"/,
    );
  });

  it('refuses a lesson that starts in an app the phone does not have', () => {
    expect(() => makeCatalogue({ apps: [notes], lessons: [lesson('x', { app: 'mail' })] })).toThrow(CatalogueError);
    expect(() => makeCatalogue({ apps: [notes], lessons: [lesson('x', { app: 'mail' })] })).toThrow(/lesson "x".*"mail"/);
  });

  it('refuses a lesson that starts on a screen the app does not have', () => {
    expect(() => makeCatalogue({ apps: [notes], lessons: [lesson('x', { app: 'notes', stack: ['list', 'gone'] })] })).toThrow(
      /screen "gone"/,
    );
  });

  it('builds the built-in catalogue', () => {
    const c = builtInCatalogue();
    expect(c.lessons.length).toBeGreaterThan(10);
    expect(c.next(c.lessons[0].id)).toBe(c.lessons[1]);
  });
});
