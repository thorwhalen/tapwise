/**
 * The speaker: reads lines aloud, each with its pre-rendered clip when there is one (a natural
 * voice), else with the device's own voice (speech synthesis). A new `speak` stops what is being
 * said, so the newest line is always the one heard.
 *
 * Browsers play sound only after the person has touched the page. `unlock` must therefore run
 * inside a touch (`unlockOnFirstTouch` does it on the first touch of the visit, and the Read aloud
 * button does it again); after it, lines can be spoken without a touch each time, which is what
 * reading aloud by itself needs.
 *
 * Clips play through one reused `<audio>` element, unlocked inside a touch: on an iPhone, Web
 * Audio is silenced by the ring/silent switch, an `<audio>` element is not (and Safari's audio
 * session is set to "playback" where it can be). Every failure is reported to `onIssue` (by default
 * the console, as `[tapwise voice] ...`), so a report of silence can say why.
 */
import { noClips, type ClipSource } from './clips';
import { spokenText } from './phrases';

export interface Speaker {
  /** whether anything can be spoken here (clips or the device's voice) */
  readonly available: boolean;
  /** say these lines one after the other, stopping whatever is being said */
  speak(lines: readonly string[]): void;
  stop(): void;
  /** allow sound for the rest of the visit: call it inside a touch or key press */
  unlock(): void;
  /** play one recorded line and one line in the device's voice, and say how each went */
  test(recorded: string, free: string): Promise<SoundCheck>;
}

/** How a test went: `ok`, or why it failed ("none" when there is no such voice here). */
export interface SoundCheck {
  recorded: string;
  device: string;
}

/** Something that can play a clip: an `<audio>` element in the browser, a fake in tests. */
export interface ClipPlayer {
  /** play these bytes (an mp3) to the end; rejects with the reason it could not */
  play(data: ArrayBuffer): Promise<void>;
  stop(): void;
  /** called inside a touch, so later plays are allowed */
  unlock(): void;
}

export interface SpeakerOptions {
  clips?: ClipSource;
  /** the device's voice; undefined where the browser has none */
  synth?: SpeechSynthesis;
  player?: ClipPlayer | undefined;
  /** the device voice's rate: a little slower than usual */
  rate?: number;
  lang?: () => string;
  onIssue?: (message: string) => void;
}

/** A WAV of a few milliseconds of silence, played inside a touch to unlock the `<audio>` element. */
function silentWav(): Blob {
  const samples = 64;
  const buf = new ArrayBuffer(44 + samples * 2);
  const v = new DataView(buf);
  const text = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + samples * 2, true); text(8, 'WAVE'); text(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true);
  v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data');
  v.setUint32(40, samples * 2, true);
  return new Blob([buf], { type: 'audio/wav' });
}

function errorText(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}

/** The browser's clip player: one `<audio>` element, reused for every clip. */
export function audioElementPlayer(): ClipPlayer | undefined {
  if (typeof Audio === 'undefined') return undefined;
  const el = new Audio();
  el.preload = 'auto';
  let url: string | null = null;
  let silence: string | null = null;
  let finish: ((e?: unknown) => void) | null = null;
  const settle = (e?: unknown) => {
    const f = finish;
    finish = null;
    f?.(e);
  };
  el.addEventListener('ended', () => settle());
  el.addEventListener('error', () => settle(new Error(`audio element error ${el.error?.code ?? ''}`.trim())));
  return {
    play(data) {
      settle();
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }));
      el.src = url;
      return new Promise<void>((resolve, reject) => {
        // a clip is a few seconds: one that has not ended in a minute is stuck
        const limit = setTimeout(() => settle(new Error('clip did not finish')), 60_000);
        finish = (e) => {
          clearTimeout(limit);
          if (e) reject(e);
          else resolve();
        };
        el.play().catch((e) => settle(e));
      });
    },
    stop() {
      el.pause();
      settle();
    },
    unlock() {
      // on an iPhone, play through the silent switch like a video does (Safari 17+)
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
      if (finish) return; // already playing: it is unlocked
      silence ??= URL.createObjectURL(silentWav());
      el.src = silence;
      el.play().catch(() => {
        /* reported when a real clip fails */
      });
    },
  };
}

function defaultSynth(): SpeechSynthesis | undefined {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
    ? window.speechSynthesis
    : undefined;
}

export function makeSpeaker({
  clips = noClips,
  synth = defaultSynth(),
  player = audioElementPlayer(),
  rate = 0.9,
  lang = () => globalThis.document?.documentElement.lang || 'en',
  onIssue = (m) => console.warn(`[tapwise voice] ${m}`),
}: SpeakerOptions = {}): Speaker {
  // each speak() gets a new turn; a line from an older turn is never started
  let turn = 0;

  function stop() {
    turn += 1;
    player?.stop();
    synth?.cancel();
  }

  /** Play a clip; the reason it failed, or null. */
  async function playClip(data: ArrayBuffer): Promise<string | null> {
    if (!player) return 'no audio player';
    try {
      await player.play(data);
      return null;
    } catch (e) {
      return errorText(e);
    }
  }

  /** Say a line in the device's voice; the reason it failed, or null. */
  function synthesize(text: string, myTurn: number): Promise<string | null> {
    if (!synth) return Promise.resolve('no speech synthesis');
    if (myTurn !== turn) return Promise.resolve(null);
    return new Promise((resolve) => {
      // some engines never say they ended (or never start): give up after a generous time
      const limit = setTimeout(() => done('speech synthesis gave no end (no voice installed, or blocked)'), 3000 + text.length * 150);
      const done = (r: string | null) => {
        clearTimeout(limit);
        resolve(r);
      };
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang();
      u.rate = rate;
      u.volume = 1;
      u.onend = () => done(null);
      u.onerror = (e) => done(`speech synthesis: ${(e as SpeechSynthesisErrorEvent).error ?? 'error'}`);
      // a cancel() just before can make some browsers drop the next utterance: speak on the next tick
      setTimeout(() => (myTurn === turn ? synth.speak(u) : done(null)), 0);
    });
  }

  async function sayAll(lines: string[], myTurn: number) {
    // start fetching every clip at once, then play them in order
    const audioFor = lines.map((line) => clips.get(line));
    for (let i = 0; i < lines.length; i++) {
      const data = await audioFor[i];
      if (myTurn !== turn) return;
      if (data) {
        const failed = await playClip(data);
        if (!failed || myTurn !== turn) continue;
        onIssue(`clip did not play (${failed}); using the device's voice`);
      }
      const failed = await synthesize(lines[i], myTurn);
      if (failed && myTurn === turn) onIssue(failed);
    }
  }

  function unlock() {
    player?.unlock();
    if (synth && !synth.speaking) {
      // an utterance started inside a touch is what lets later ones play (iPhone)
      const silent = new SpeechSynthesisUtterance(' ');
      silent.volume = 0;
      synth.speak(silent);
    }
  }

  return {
    available: Boolean(synth) || clips !== noClips,
    speak(lines) {
      stop();
      const spoken = lines.map(spokenText).filter(Boolean);
      if (spoken.length) void sayAll(spoken, turn);
    },
    stop,
    unlock,
    async test(recorded, free) {
      stop();
      const myTurn = turn;
      const data = await clips.get(spokenText(recorded));
      const rec = data ? ((await playClip(data)) ?? 'ok') : 'none';
      if (rec !== 'ok' && rec !== 'none') onIssue(`test: clip did not play (${rec})`);
      const dev = synth ? ((await synthesize(free, myTurn)) ?? 'ok') : 'none';
      if (dev !== 'ok' && dev !== 'none') onIssue(`test: ${dev}`);
      return { recorded: rec, device: dev };
    },
  };
}

/** Unlock the speaker on the first touch or key press of the visit. Returns a function that undoes it. */
export function unlockOnFirstTouch(speaker: Speaker, target: EventTarget = window): () => void {
  const events = ['pointerdown', 'keydown'] as const;
  const once = () => {
    speaker.unlock();
    undo();
  };
  function undo() {
    for (const e of events) target.removeEventListener(e, once, true);
  }
  for (const e of events) target.addEventListener(e, once, true);
  return undo;
}
