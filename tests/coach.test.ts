import { describe, expect, it } from 'vitest';
import { hintsShown, showsDemo, showsHighlight, startLadder, step } from '../src/coach/ladder';
import { localStore, memoryStore } from '../src/store/kv';
import { loadDone, loadSettings, markDone, resetDone, saveSettings } from '../src/store/settings';

describe('hint ladder', () => {
  it('climbs word hints, then a highlight, then a demonstration, when asked', () => {
    let l = startLadder(2, 0);
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      seen.push(`${hintsShown(l)}${showsHighlight(l) ? 'H' : ''}${showsDemo(l) ? 'D' : ''}`);
      l = step(l, { type: 'ask', now: i });
    }
    expect(seen).toEqual(['0', '1', '2', '2H', '2HD']);
    expect(step(l, { type: 'ask', now: 9 }).rung).toBe(l.rung);
  });

  it('climbs one rung after two unhelpful moves', () => {
    let l = startLadder(1, 0);
    l = step(l, { type: 'miss', now: 1 });
    expect(l.rung).toBe(0);
    l = step(l, { type: 'miss', now: 2 });
    expect(l.rung).toBe(1);
  });

  it('forgives a miss after progress, but never takes help away', () => {
    let l = step(startLadder(1, 0), { type: 'ask', now: 0 });
    l = step(l, { type: 'miss', now: 1 });
    l = step(l, { type: 'progress', now: 2 });
    l = step(l, { type: 'miss', now: 3 });
    expect(l.rung).toBe(1);
  });

  it('climbs after a long pause without progress', () => {
    let l = startLadder(1, 0);
    l = step(l, { type: 'tick', now: 19_000 });
    expect(l.rung).toBe(0);
    l = step(l, { type: 'tick', now: 20_000 });
    expect(l.rung).toBe(1);
    l = step(l, { type: 'tick', now: 25_000 });
    expect(l.rung).toBe(1);
  });
});

describe('settings and progress', () => {
  it('detects the platform and keeps what the learner chose', () => {
    const store = memoryStore();
    expect(loadSettings(store, 'Mozilla/5.0 (Linux; Android 14)').platform).toBe('android');
    expect(loadSettings(store, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)').platform).toBe('ios');
    expect(loadSettings(store, 'iPhone').autoRead).toBe(false); // reading aloud by itself is off by default
    saveSettings(store, { platform: 'android', textSize: 'largest', autoRead: true });
    expect(loadSettings(store, 'iPhone')).toEqual({ platform: 'android', textSize: 'largest', autoRead: true });
  });

  it('ignores damaged saved values', () => {
    const store = memoryStore();
    store.set('settings', { platform: 'nokia', textSize: 3, autoRead: 'yes' });
    store.set('done', 'oops');
    expect(loadSettings(store, 'iPhone')).toEqual({ platform: 'ios', textSize: 'large', autoRead: false });
    expect(loadDone(store)).toEqual([]);
  });

  it('records finished lessons once, and resets', () => {
    const store = memoryStore();
    markDone(store, 'tap');
    expect(markDone(store, 'tap')).toEqual(['tap']);
    resetDone(store);
    expect(loadDone(store)).toEqual([]);
  });

  it('falls back to memory when storage refuses writes', () => {
    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    } as unknown as Storage;
    const store = localStore('tapwise:', refusing);
    store.set('done', ['tap']);
    expect(store.get('done')).toEqual(['tap']);
  });
});

describe('the learner\'s place in a lesson', () => {
  it('is kept and cleared through the store', async () => {
    const { loadPlace, savePlace } = await import('../src/store/settings');
    const { memoryStore } = await import('../src/store/kv');
    const store = memoryStore();
    expect(loadPlace(store, 'tap')).toBeNull();
    savePlace(store, 'tap', { exercise: 0, step: 1, of: 2 });
    expect(loadPlace(store, 'tap')).toEqual({ exercise: 0, step: 1, of: 2 });
    savePlace(store, 'tap', null);
    expect(loadPlace(store, 'tap')).toBeNull();
  });
});
