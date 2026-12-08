/**
 * The speaker: reads lines aloud, each with its pre-rendered clip when there is one (a natural
 * voice), else with the device's own voice (speech synthesis). A new `speak` stops what is being
 * said, so the newest line is always the one heard.
 *
 * Browsers play sound only after the person has touched the page. `unlock` must therefore run
 * inside the first touch of the visit (`unlockOnFirstTouch` arranges that); after it, lines can be
 * spoken without a touch each time, which is what reading aloud automatically needs.
 *
 * Clips play through Web Audio rather than an `<audio>` element: once its context is resumed in a
 * touch it stays allowed for the visit on every browser, including Safari on iPhone, where each
 * `<audio>` element would need a touch of its own. It also needs no `media-src` in the page's
 * Content-Security-Policy.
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
}

export interface SpeakerOptions {
  clips?: ClipSource;
  /** the device's voice; undefined where the browser has none */
  synth?: SpeechSynthesis;
  makeAudioContext?: () => AudioContext | undefined;
  /** the device voice's rate: a little slower than usual */
  rate?: number;
  lang?: () => string;
}

function defaultAudioContext(): AudioContext | undefined {
  const Ctor = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  try {
    return Ctor ? new Ctor() : undefined;
  } catch {
    return undefined;
  }
}

function defaultSynth(): SpeechSynthesis | undefined {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
    ? window.speechSynthesis
    : undefined;
}

export function makeSpeaker({
  clips = noClips,
  synth = defaultSynth(),
  makeAudioContext = defaultAudioContext,
  rate = 0.9,
  lang = () => globalThis.document?.documentElement.lang || 'en',
}: SpeakerOptions = {}): Speaker {
  let ctx: AudioContext | undefined;
  let playing: AudioBufferSourceNode | null = null;
  // each speak() gets a new turn; a line from an older turn is never started
  let turn = 0;

  function audio(): AudioContext | undefined {
    ctx ??= makeAudioContext();
    return ctx;
  }

  function stop() {
    turn += 1;
    try {
      playing?.stop();
    } catch {
      /* already ended */
    }
    playing = null;
    synth?.cancel();
  }

  async function playClip(data: ArrayBuffer, myTurn: number): Promise<boolean> {
    const context = audio();
    if (!context) return false;
    try {
      if (context.state === 'suspended') await context.resume();
      const buffer = await context.decodeAudioData(data.slice(0));
      if (myTurn !== turn) return true;
      await new Promise<void>((done) => {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        source.onended = () => done();
        playing = source;
        source.start();
      });
      return true;
    } catch {
      return false;
    }
  }

  function synthesize(text: string, myTurn: number): Promise<void> {
    if (!synth || myTurn !== turn) return Promise.resolve();
    return new Promise((done) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang();
      u.rate = rate;
      u.onend = () => done();
      u.onerror = () => done();
      // Safari can drop an utterance spoken right after cancel()
      setTimeout(() => (myTurn === turn ? synth.speak(u) : done()), 50);
    });
  }

  async function sayAll(lines: string[], myTurn: number) {
    // start fetching every clip at once, then play them in order
    const audioFor = lines.map((line) => clips.get(line));
    for (let i = 0; i < lines.length; i++) {
      const data = await audioFor[i];
      if (myTurn !== turn) return;
      if (!(data && (await playClip(data, myTurn)))) await synthesize(lines[i], myTurn);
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
    unlock() {
      const context = audio();
      if (context) {
        void context.resume().catch(() => {});
        // a moment of silence, played inside the touch, is what lets later sound play
        const source = context.createBufferSource();
        source.buffer = context.createBuffer(1, 1, 22050);
        source.connect(context.destination);
        source.start();
      }
      if (synth) {
        const silent = new SpeechSynthesisUtterance('');
        silent.volume = 0;
        synth.speak(silent);
      }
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
