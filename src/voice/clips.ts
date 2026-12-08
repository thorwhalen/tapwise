/**
 * Pre-rendered voice clips: the fixed lines tapwise speaks, rendered once with a natural voice at
 * build time (`scripts/voice/`) and shipped as files under `voice/`.
 *
 * `voice/manifest.json` maps each line's spoken text (see `spokenText`) to its clip file. A clip's
 * file name is a hash of everything that reaches the audio (text, voice, model, settings), so a
 * changed line or voice gets a new file and an old copy is never played for new words; a line with
 * no clip (new, changed and not yet rendered, or free text) is left to the device's own voice.
 *
 * Clips are fetched the first time they are spoken, not when the app installs (the whole set is a
 * few megabytes), and kept in the browser's Cache Storage under `CLIP_CACHE`: it holds binary
 * responses of any size, survives app updates (the service worker only clears its own `tapwise-`
 * caches), and works offline. localStorage would not do: it keeps only strings, about 5 MB in all,
 * and blocks the page while it reads. Since a file name never changes meaning, a cached clip never
 * goes stale.
 */

export interface ClipManifest {
  /** what rendered the clips (for people reading the file; the app only uses `clips`) */
  voice?: Record<string, unknown>;
  /** spoken text -> clip path, relative to the manifest */
  clips: Record<string, string>;
}

export interface ClipSource {
  /** the clip's audio for this spoken text, or null when there is none (or it cannot be loaded) */
  get(text: string): Promise<ArrayBuffer | null>;
}

/** The Cache Storage cache that keeps clips on the device. */
export const CLIP_CACHE = 'tapwise.voice.v1';

/** No clips: every line goes to the device's voice. */
export const noClips: ClipSource = { get: async () => null };

export interface ClipLibraryOptions {
  /** where the manifest is, relative to the page */
  manifestUrl?: string;
  fetch?: typeof fetch;
  /** the browser's Cache Storage, or undefined where there is none (then clips are fetched each time) */
  caches?: CacheStorage;
}

/**
 * Clips listed in a manifest on the web host, kept on the device after their first use. Any
 * failure (no manifest, offline before a first use, storage refused) is quiet: the line is spoken
 * by the device's voice instead.
 */
export function clipLibrary({
  manifestUrl = 'voice/manifest.json',
  fetch: fetchFn = globalThis.fetch?.bind(globalThis),
  caches: cacheStorage = globalThis.caches,
}: ClipLibraryOptions = {}): ClipSource {
  let manifest: Promise<Map<string, string>> | null = null;

  function clipUrls(): Promise<Map<string, string>> {
    manifest ??= (async () => {
      const base = new URL(manifestUrl, globalThis.location?.href ?? 'http://localhost/');
      const res = await fetchFn(base.href);
      if (!res.ok) throw new Error(`voice manifest: ${res.status}`);
      const body = (await res.json()) as ClipManifest;
      return new Map(Object.entries(body.clips ?? {}).map(([text, path]) => [text, new URL(path, base).href]));
    })().catch(() => {
      manifest = null; // try again next time (it may have been a passing network failure)
      return new Map<string, string>();
    });
    return manifest;
  }

  async function cached(url: string): Promise<ArrayBuffer> {
    const cache = await cacheStorage?.open(CLIP_CACHE).catch(() => undefined);
    const hit = await cache?.match(url);
    if (hit) return hit.arrayBuffer();
    const res = await fetchFn(url);
    if (!res.ok) throw new Error(`voice clip: ${res.status}`);
    await cache?.put(url, res.clone()).catch(() => {
      /* storage full or refused: play it anyway */
    });
    return res.arrayBuffer();
  }

  return {
    async get(text) {
      const url = (await clipUrls()).get(text);
      if (!url) return null;
      try {
        return await cached(url);
      } catch {
        return null;
      }
    },
  };
}
