// The voice: what is spoken for a line, which lines are pre-rendered, and how the speaker picks a
// clip or the device's voice.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LESSONS } from '../src/lessons/builtin';
import { say } from '../src/lessons/say';
import { PLATFORMS } from '../src/platform/profiles';
import { FIXED_LINES } from '../src/coach/lines';
import { fixedPhrases, spokenText } from '../src/voice/phrases';
import { clipLibrary, CLIP_CACHE, type ClipManifest } from '../src/voice/clips';
import { makeSpeaker } from '../src/voice/speaker';

const platforms = Object.values(PLATFORMS);

describe('spoken text', () => {
  it('drops the symbols drawn for buttons, and the space they leave', () => {
    expect(spokenText('Tap the three dots ⋯ at the top right.')).toBe('Tap the three dots at the top right.');
    expect(spokenText('the triangle pointing left ◀')).toBe('the triangle pointing left');
    expect(spokenText('Three dots ⋮ mean "More".')).toBe('Three dots mean "More".');
  });

  it('covers every task and hint of every lesson on every platform, and the coach lines', () => {
    const phrases = new Set(fixedPhrases({ lessons: LESSONS }, platforms));
    for (const p of platforms)
      for (const l of LESSONS)
        for (const e of l.exercises)
          for (const st of e.steps) {
            expect(phrases).toContain(spokenText(say(st.say, p)));
            for (const h of st.hints) expect(phrases).toContain(spokenText(say(h, p)));
          }
    for (const line of FIXED_LINES) expect(phrases).toContain(line);
    for (const phrase of phrases) expect(phrase).not.toMatch(/[⋯⋮◀‹←☰{}]/u);
  });
});

describe('the shipped clips', () => {
  const dir = path.join(__dirname, '..', 'public', 'voice');
  const manifestPath = path.join(dir, 'manifest.json');

  it.runIf(existsSync(manifestPath))('every clip the manifest names is shipped, and only fixed lines have one', () => {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as ClipManifest;
    const phrases = new Set(fixedPhrases({ lessons: LESSONS }, platforms));
    for (const [text, file] of Object.entries(manifest.clips)) {
      expect(existsSync(path.join(dir, file)), file).toBe(true);
      expect(phrases.has(text), `a clip for a line tapwise no longer says: ${text}`).toBe(true);
    }
  });
});

function fakeResponse(body: unknown, ok = true): Response {
  const bytes = body instanceof ArrayBuffer ? body : new TextEncoder().encode(JSON.stringify(body)).buffer;
  return {
    ok,
    status: ok ? 200 : 404,
    json: async () => body,
    arrayBuffer: async () => bytes,
    clone() {
      return this;
    },
  } as unknown as Response;
}

describe('the clip library', () => {
  const manifest = { clips: { 'Well done!': 'clips/abc.mp3' } };

  it('fetches a clip once, then serves it from the device', async () => {
    const stored = new Map<string, Response>();
    const cache = { match: async (u: string) => stored.get(u), put: async (u: string, r: Response) => void stored.set(u, r) };
    const caches = { open: vi.fn(async () => cache) } as unknown as CacheStorage;
    const fetch = vi.fn(async (url: string) => fakeResponse(url.endsWith('manifest.json') ? manifest : new ArrayBuffer(3)));
    const clips = clipLibrary({ fetch: fetch as unknown as typeof globalThis.fetch, caches });
    expect((await clips.get('Well done!'))?.byteLength).toBe(3);
    expect((await clips.get('Well done!'))?.byteLength).toBe(3);
    expect(fetch.mock.calls.map(([u]) => String(u).split('/').pop())).toEqual(['manifest.json', 'abc.mp3']);
    expect(caches.open).toHaveBeenCalledWith(CLIP_CACHE);
    // the service worker clears only its own caches (tapwise-<build>): the clips must survive a new build
    expect(CLIP_CACHE.startsWith('tapwise-')).toBe(false);
  });

  it('has nothing for a line with no clip, and stays quiet when the host fails', async () => {
    const ok = clipLibrary({ fetch: (async () => fakeResponse(manifest)) as unknown as typeof fetch, caches: undefined });
    expect(await ok.get('Something new')).toBeNull();
    const down = clipLibrary({ fetch: (async () => fakeResponse({}, false)) as unknown as typeof fetch, caches: undefined });
    expect(await down.get('Well done!')).toBeNull();
  });
});

describe('the speaker', () => {
  class FakeUtterance {
    lang = '';
    rate = 1;
    volume = 1;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(public text: string) {}
  }

  function fakes() {
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    const spoken: string[] = [];
    const synth = {
      speak: (u: FakeUtterance) => {
        spoken.push(u.text);
        setTimeout(() => u.onend?.(), 0);
      },
      cancel: vi.fn(),
    } as unknown as SpeechSynthesis;
    const played: number[] = [];
    const ctx = {
      state: 'running',
      destination: {},
      resume: async () => {},
      decodeAudioData: async (d: ArrayBuffer) => ({ length: d.byteLength }),
      createBuffer: () => ({}),
      createBufferSource() {
        const src = {
          buffer: null as null | { length: number },
          onended: null as null | (() => void),
          connect() {},
          start() {
            if (src.buffer?.length) played.push(src.buffer.length);
            setTimeout(() => src.onended?.(), 0);
          },
          stop() {},
        };
        return src;
      },
    } as unknown as AudioContext;
    return { spoken, played, synth, ctx };
  }

  it('plays the clip for a fixed line, and the device voice for anything else, in order', async () => {
    const { spoken, played, synth, ctx } = fakes();
    const clips = { get: async (t: string) => (t === 'Well done!' ? new ArrayBuffer(7) : null) };
    const speaker = makeSpeaker({ clips, synth, makeAudioContext: () => ctx });
    speaker.speak(['Well done!', 'Tap the three dots ⋯ now.']);
    await vi.waitFor(() => expect(spoken).toEqual(['Tap the three dots now.']));
    expect(played).toEqual([7]);
  });

  it('stops the old lines when new ones come', async () => {
    const { spoken, synth, ctx } = fakes();
    const speaker = makeSpeaker({ synth, makeAudioContext: () => ctx });
    speaker.speak(['First line.']);
    speaker.speak(['Second line.']);
    await vi.waitFor(() => expect(spoken).toEqual(['Second line.']));
    await new Promise((r) => setTimeout(r, 80));
    expect(spoken).toEqual(['Second line.']);
  });
});
