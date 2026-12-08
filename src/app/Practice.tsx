/**
 * The practice screen: the coach's instructions on top (or at the side on a wide screen), the
 * practice phone below, and the hint ladder between them.
 *
 * The coach never says how to reach a goal in code: it asks the phone (`solve`) for the next move
 * from wherever the learner is, and uses it to judge a move (did it bring the goal closer?), to
 * place the ring, and to drive the demonstration finger.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { ArrowLeft, Check, Lightbulb, RotateCcw, Volume2 } from 'lucide-preact';
import { SimPhone, type MissReason } from '../sim/SimPhone';
import { apply, movesFrom, reached, solve, systemBackMove, type Move, type Phone, type SimState } from '../sim/state';
import { exerciseStart, stepStart, type Catalogue } from '../lessons/catalogue';
import type { LessonPlace } from '../store/settings';
import { say } from '../lessons/say';
import type { Lesson } from '../lessons/schema';
import { DEFAULT_LADDER_CONFIG, demoRung, highlightRung, hintsShown, showsDemo, showsHighlight, startLadder, step as ladderStep } from '../coach/ladder';
import type { PlatformProfile } from '../platform/profiles';

/** how long "Well done" shows before the next step */
const PRAISE_MS = 1400;

/** What to say when a touch did nothing. */
const MISS_NOTES: Record<MissReason, string> = {
  'nothing-there': 'Nothing happens there. Try again.',
  'long-press': 'That was a long touch. A tap is quick: touch, and lift your finger straight away.',
  unclear: 'Your finger moved a little. For a tap keep it still; for a swipe, slide further.',
  'edge-miss': 'Nearly! Start the slide right at the edge of the practice phone.',
  'home-miss': 'Nearly! Start the slide on the bar at the very bottom of the practice phone.',
  'double-tap-slow': 'That was one tap. For a double tap, tap twice, a little faster.',
};

const DEMO_LINE = 'Watch the finger, then do the same.';
const RING_LINE = 'Start inside the orange outline.';
const OFF_TRACK_NOTE = 'That went somewhere else. No harm done: find your way back, or start this step again.';
const WELCOME_BACK_NOTE = 'Welcome back: carrying on where you left off.';

/** The event the native app shells send when the phone's own Back button is pressed. */
export const SYSTEM_BACK_EVENT = 'tapwise:system-back';

/** The same place on the practice phone (by value: a way there and back is not "off track"). */
function samePlace(a: SimState, b: SimState): boolean {
  return a.app === b.app && a.overlay === b.overlay && a.stack.join('/') === b.stack.join('/') && JSON.stringify(a.photo) === JSON.stringify(b.photo);
}

function distance(state: SimState, goal: Parameters<typeof solve>[1], phone: Phone, platform: PlatformProfile): number {
  return solve(state, goal, phone, platform)?.length ?? Number.POSITIVE_INFINITY;
}

/** The Hint button says what it will give next: a word hint, the ring, or the demonstration. */
function hintLabel(nextRung: number, ringRung: number): string {
  if (nextRung < ringRung) return 'Hint';
  return nextRung === ringRung ? 'Show me where' : 'Show me how';
}

export interface PracticeProps {
  /** the phone the lesson runs on, and the lessons that may follow it */
  catalogue: Catalogue;
  lesson: Lesson;
  platform: PlatformProfile;
  onFinish: (lessonId: string) => void;
  onStop: () => void;
  /** where to carry on from, if the learner left this lesson part-way */
  resumeAt?: LessonPlace | null;
  /** called with the step the learner is on (null when the lesson is finished), to keep it */
  onPlace?: (place: LessonPlace | null) => void;
  onOpenLesson: (lessonId: string) => void;
  now?: () => number;
}

export function Practice({
  catalogue,
  lesson,
  platform,
  onFinish,
  onStop,
  onOpenLesson,
  resumeAt = null,
  onPlace = () => {},
  now = () => Date.now(),
}: PracticeProps) {
  const { phone } = catalogue;
  const totalSteps = lesson.exercises.reduce((n, e) => n + e.steps.length, 0);
  const [start] = useState(() => {
    const place = validPlace(resumeAt);
    if (!place) return { exercise: 0, step: 0 };
    const ex = lesson.exercises[place.exercise];
    // a place that no longer makes sense (the lesson changed) starts the lesson again
    return reached(stepStart(ex, place.step, phone, platform), ex.steps[place.step].goal) ? { exercise: 0, step: 0 } : place;
  });
  const [pos, setPos] = useState(start);
  const exercise = lesson.exercises[pos.exercise];
  const current = exercise.steps[pos.step];
  // where the phone was when this step began, for "Start this step again"
  const [begun, setBegun] = useState<SimState>(() => stepStart(lesson.exercises[start.exercise], start.step, phone, platform));
  const [sim, setSim] = useState<SimState>(begun);
  const [ladder, setLadder] = useState(() => startLadder(current.hints.length, now()));
  const [status, setStatus] = useState<'doing' | 'praise' | 'done'>('doing');
  const [note, setNote] = useState<string | null>(() =>
    start.exercise + start.step > 0 ? WELCOME_BACK_NOTE : null,
  );

  function validPlace(place: LessonPlace | null): LessonPlace | null {
    if (!place) return null;
    const ex = lesson.exercises[place.exercise];
    const fits = ex && place.step >= 0 && place.step < ex.steps.length && (place.of === undefined || place.of === totalSteps);
    return fits ? { exercise: place.exercise, step: place.step } : null;
  }

  const stepNumber = lesson.exercises.slice(0, pos.exercise).reduce((n, e) => n + e.steps.length, 0) + pos.step + 1;

  // the idle clock: help rises after a long pause
  useEffect(() => {
    if (status !== 'doing') return;
    const id = setInterval(() => setLadder((l) => ladderStep(l, { type: 'tick', now: now() }, DEFAULT_LADDER_CONFIG)), 1000);
    return () => clearInterval(id);
  }, [status]);

  // after "Well done", move on (cancelled if the learner stops first)
  useEffect(() => {
    if (status !== 'praise') return;
    const id = setTimeout(advance, PRAISE_MS);
    return () => clearTimeout(id);
  }, [status]);

  // keep the learner's place, so leaving and coming back carries on here
  useEffect(() => {
    if (status !== 'done') onPlace({ ...pos, of: totalSteps });
  }, [pos, status]);

  const next: Move | null = useMemo(
    () => (status === 'doing' ? (solve(sim, current.goal, phone, platform)?.[0] ?? null) : null),
    [sim, current, phone, platform, status],
  );

  /** Move to the next step that is not already done, or finish. */
  function advance() {
    let { exercise: e, step: st } = pos;
    let state = sim;
    for (;;) {
      const ex = lesson.exercises[e];
      if (st + 1 < ex.steps.length) st += 1;
      else if (e + 1 < lesson.exercises.length) {
        e += 1;
        st = 0;
        state = exerciseStart(lesson.exercises[e], phone);
      } else {
        setStatus('done');
        onFinish(lesson.id);
        onPlace(null);
        return;
      }
      if (!reached(state, lesson.exercises[e].steps[st].goal)) break;
    }
    setSim(state);
    setBegun(state);
    setPos({ exercise: e, step: st });
    setLadder(startLadder(lesson.exercises[e].steps[st].hints.length, now()));
    setStatus('doing');
  }

  const isLastStep = () => pos.exercise + 1 >= lesson.exercises.length && pos.step + 1 >= exercise.steps.length;

  function onMove(move: Move) {
    const after = apply(sim, move.action, phone);
    setNote(null);
    if (reached(after, current.goal)) {
      setSim(after);
      setStatus('praise');
      // count the lesson as done now, even if the learner stops during the praise
      if (isLastStep()) {
        onFinish(lesson.id);
        onPlace(null);
      }
      return;
    }
    const before = distance(sim, current.goal, phone, platform);
    const closer = distance(after, current.goal, phone, platform) < before;
    setSim(after);
    if (!closer) setNote(OFF_TRACK_NOTE);
    setLadder((l) => ladderStep(l, { type: closer ? 'progress' : 'miss', now: now() }));
  }

  function onMiss(reason: MissReason) {
    setNote(MISS_NOTES[reason]);
    setLadder((l) => ladderStep(l, { type: 'miss', now: now() }));
  }

  // when help rises (asked for, after misses, or after a pause), the new hint replaces any note
  useEffect(() => {
    if (ladder.rung > 0) setNote(null);
  }, [ladder.rung]);

  // the phone's own Back button (native app shells) acts on the practice phone, like a back swipe
  useEffect(() => {
    const onSystemBack = (e: Event) => {
      e.preventDefault();
      if (status !== 'doing') return;
      const back = systemBackMove(movesFrom(sim, phone, platform));
      if (back) onMove(back);
      else onMiss('nothing-there');
    };
    window.addEventListener(SYSTEM_BACK_EVENT, onSystemBack);
    return () => window.removeEventListener(SYSTEM_BACK_EVENT, onSystemBack);
  });

  const offTrack = status === 'doing' && !samePlace(sim, begun);
  function restartStep() {
    setSim(begun);
    setNote(null);
    document.getElementById('coach-task')?.focus();
  }

  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  function readAloud(text: string) {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = document.documentElement.lang || 'en';
    u.rate = 0.9; // a little slower than usual
    setTimeout(() => synth.speak(u), 50); // Safari can drop an utterance spoken right after cancel()
  }
  useEffect(() => () => {
    if (canSpeak) window.speechSynthesis.cancel();
  }, []);

  const demo = showsDemo(ladder) ? next : null;
  const ring = showsHighlight(ladder) ? next : null;
  // one help line: the latest word hint, then what the ring or the finger is for
  const shown = hintsShown(ladder);
  const help = [
    shown > 0 ? say(current.hints[shown - 1], platform) : '',
    demo ? DEMO_LINE : ring ? RING_LINE : '',
  ]
    .filter(Boolean)
    .join(' ');
  // a screen reader hears the task when a lesson opens, and "Lesson complete" at the end
  // (a live region does not announce the text it starts with)
  useEffect(() => {
    if (status === 'doing' || status === 'done') document.getElementById('coach-task')?.focus({ preventScroll: true });
  }, [status === 'done']);
  const nextLesson = catalogue.next(lesson.id);
  const sizers = useMemo(() => {
    const longest = (texts: string[]) => texts.reduce((a, b) => (b.length > a.length ? b : a), '');
    const notes = [...Object.values(MISS_NOTES), OFF_TRACK_NOTE, WELCOME_BACK_NOTE];
    return lesson.exercises.flatMap((e) =>
      e.steps.map((st) => ({
        task: say(st.say, platform),
        help: longest([...st.hints.map((h) => `${say(h, platform)} ${DEMO_LINE}`), ...notes]),
      })),
    );
  }, [lesson, platform]);

  return (
    <main class="practice">
      <section class="coach" aria-labelledby="coach-task">
        <div class="coach-top">
          <button class="button button-leave" type="button" onClick={onStop}>
            <ArrowLeft size={22} aria-hidden /> Leave
          </button>
          {status === 'doing' && ladder.rung < demoRung(ladder) && (
            <button
              class="button button-hint"
              type="button"
              data-testid="hint"
              onClick={() => setLadder((l) => ladderStep(l, { type: 'ask', now: now() }))}
            >
              <Lightbulb size={22} aria-hidden /> {hintLabel(ladder.rung + 1, highlightRung(ladder))}
            </button>
          )}
        </div>
        <p class="coach-lesson">
          Step {Math.min(stepNumber, totalSteps)} of {totalSteps}
          <span class="coach-lesson-title"> · {say(lesson.title, platform)}</span>
        </p>
        {status === 'done' ? (
          <div class="coach-done">
            <p id="coach-task" class="coach-task" tabIndex={-1}>
              <Check size={28} aria-hidden /> Lesson complete. Well done!
            </p>
            <div class="coach-actions">
              {nextLesson && (
                <button class="button button-primary" type="button" onClick={() => onOpenLesson(nextLesson.id)}>
                  Next lesson: {say(nextLesson.title, platform)}
                </button>
              )}
              <button class="button" type="button" onClick={onStop}>
                All lessons
              </button>
            </div>
          </div>
        ) : (
          <div class="coach-body">
            <div class="coach-live">
              <p id="coach-task" class="coach-task" data-testid="task" tabIndex={-1} aria-live="polite">
                {say(current.say, platform)}
              </p>
              <div class="coach-tools">
                {canSpeak && (
                  <button
                    class="button button-small"
                    type="button"
                    onClick={() => readAloud([say(current.say, platform), note ?? help].filter(Boolean).join(' '))}
                  >
                    <Volume2 size={20} aria-hidden /> Read aloud
                  </button>
                )}
                <button
                  class={`button button-small${offTrack ? '' : ' is-gone'}`}
                  type="button"
                  data-testid="restart-step"
                  onClick={restartStep}
                  disabled={!offTrack}
                  aria-hidden={!offTrack}
                >
                  <RotateCcw size={20} aria-hidden /> Start this step again
                </button>
              </div>
              {/* one line of help: praise, else a note about the last touch, else the hint */}
              <div class="coach-help" aria-live="polite">
                {status === 'praise' ? (
                  <p class="coach-praise" data-testid="praise">
                    <Check size={24} aria-hidden /> Well done!
                  </p>
                ) : note ? (
                  <p class="coach-note" data-testid="note">
                    {note}
                  </p>
                ) : (
                  help && (
                    <p class="coach-hint" data-testid="help">
                      <Lightbulb size={22} aria-hidden /> <span>{help}</span>
                    </p>
                  )
                )}
              </div>
            </div>
            {/* invisible copies of the lesson's longest texts keep the coach one height, so the phone never moves */}
            {sizers.map((t, i) => (
              <div class="coach-sizer" aria-hidden="true" key={i}>
                <p class="coach-task">{t.task}</p>
                <div class="coach-tools">
                  <span class="button button-small">
                    <Volume2 size={20} /> Read aloud
                  </span>
                  <span class="button button-small">
                    <RotateCcw size={20} /> Start this step again
                  </span>
                </div>
                <p class="coach-hint">
                  <Lightbulb size={22} /> <span>{t.help}</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
      <div class="practice-stage">
        <SimPhone
          phone={phone}
          platform={platform}
          state={sim}
          onMove={onMove}
          onMiss={onMiss}
          onTouch={() => setNote(null)}
          expected={next}
          highlight={ring}
          demo={demo}
          paused={status !== 'doing'}
        />
      </div>
    </main>
  );
}
