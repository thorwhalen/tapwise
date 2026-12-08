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

describe('makeCatalogue checks the phone and the goals', () => {
  const broken = (patch: Partial<App>): App => ({ ...notes, ...patch });

  it('refuses two apps with the same id', () => {
    expect(() => makeCatalogue({ apps: [notes, notes], lessons: [] })).toThrow(/two apps have the id "notes"/);
  });

  it('refuses a link to a screen the app does not have', () => {
    const bad = broken({ screens: [{ id: 'list', title: 'Notes', body: [{ kind: 'row', label: 'Lost', to: 'nowhere' }] }] });
    expect(() => makeCatalogue({ apps: [bad], lessons: [] })).toThrow(/a row on screen "list" leads to screen "nowhere"/);
  });

  it('refuses two screens with the same id', () => {
    const bad = broken({ screens: [notes.screens[0], notes.screens[0], notes.screens[1]] });
    expect(() => makeCatalogue({ apps: [bad], lessons: [] })).toThrow(/two screens with the id "list"/);
  });

  it('refuses a start with an empty list of screens, or screens on the home screen', () => {
    expect(() => makeCatalogue({ apps: [notes], lessons: [lesson('x', { app: 'notes', stack: [] })] })).toThrow(/no screen open/);
    expect(() => makeCatalogue({ apps: [notes], lessons: [lesson('x', { app: null, stack: ['list'] })] })).toThrow(/home screen/);
  });

  it('with platforms, refuses a step that cannot be reached', () => {
    const unreachable: Lesson = {
      ...lesson('x', { app: null }),
      exercises: [{ start: { app: null }, steps: [{ say: 'Go to mail.', goal: { kind: 'at', app: 'mail' }, hints: ['-'] }] }],
    };
    expect(() => makeCatalogue({ apps: [notes], lessons: [unreachable] })).not.toThrow();
    expect(() => makeCatalogue({ apps: [notes], lessons: [unreachable] }, { platforms: [PLATFORMS.ios] })).toThrow(
      /lesson "x", exercise 1, step 1 cannot be reached on an iPhone/,
    );
  });
});
