/**
 * The practice screen: the coach's instructions on top (or at the side on a wide screen), the
 * practice phone below, and the hint ladder between them.
 *
 * The coach never says how to reach a goal in code: it asks the phone (`solve`) for the next move
 * from wherever the learner is, and uses it to judge a move (did it bring the goal closer?), to
 * place the ring, and to drive the demonstration finger.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Check, Lightbulb, X } from 'lucide-preact';
import { SimPhone, type MissReason } from '../sim/SimPhone';
import { apply, HOME, movesFrom, openAt, reached, solve, type Move, type Phone, type SimState } from '../sim/state';
import type { Catalogue } from '../lessons/catalogue';
import { say } from '../lessons/say';
import type { Exercise, Lesson } from '../lessons/schema';
import { DEFAULT_LADDER_CONFIG, demoRung, highlightRung, hintsShown, showsDemo, showsHighlight, startLadder, step as ladderStep } from '../coach/ladder';
import type { PlatformProfile } from '../platform/profiles';

/** how long "Well done" shows before the next step */
const PRAISE_MS = 1400;
/** how long a "nothing happened" note stays */
const NOTE_MS = 3500;

/** What to say when a touch did nothing. */
const MISS_NOTES: Record<MissReason, string> = {
  'nothing-there': 'Nothing happens there. Try again.',
  'long-press': 'That was a long touch. A tap is quick: touch, and lift your finger straight away.',
  unclear: 'Your finger moved a little. For a tap keep it still; for a swipe, slide further.',
};

/** The event the native app shells send when the phone's own Back button is pressed. */
export const SYSTEM_BACK_EVENT = 'tapwise:system-back';

function startOf(exercise: Exercise, phone: Phone): SimState {
  const { app, stack } = exercise.start;
  return app ? openAt(app, ...(stack ?? [phone.app(app).start])) : HOME;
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
  onOpenLesson: (lessonId: string) => void;
  now?: () => number;
}

export function Practice({ catalogue, lesson, platform, onFinish, onStop, onOpenLesson, now = () => Date.now() }: PracticeProps) {
  const { phone } = catalogue;
  const [pos, setPos] = useState({ exercise: 0, step: 0 });
  const exercise = lesson.exercises[pos.exercise];
  const current = exercise.steps[pos.step];
  const [sim, setSim] = useState<SimState>(() => startOf(lesson.exercises[0], phone));
  const [ladder, setLadder] = useState(() => startLadder(current.hints.length, now()));
  const [status, setStatus] = useState<'doing' | 'praise' | 'done'>('doing');
  const [note, setNote] = useState<string | null>(null);

  const totalSteps = lesson.exercises.reduce((n, e) => n + e.steps.length, 0);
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

  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(id);
  }, [note]);

  const next: Move | null = useMemo(
    () => (status === 'doing' ? (solve(sim, current.goal, phone, platform)?.[0] ?? null) : null),
    [sim, current, platform, status],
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
        state = startOf(lesson.exercises[e], phone);
      } else {
        setStatus('done');
        onFinish(lesson.id);
        return;
      }
      if (!reached(state, lesson.exercises[e].steps[st].goal)) break;
    }
    setSim(state);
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
      if (isLastStep()) onFinish(lesson.id);
      return;
    }
    const closer = distance(after, current.goal, phone, platform) < distance(sim, current.goal, phone, platform);
    setSim(after);
    setLadder((l) => ladderStep(l, { type: closer ? 'progress' : 'miss', now: now() }));
  }

  function onMiss(reason: MissReason) {
    setNote(MISS_NOTES[reason]);
    setLadder((l) => ladderStep(l, { type: 'miss', now: now() }));
  }

  // the phone's own Back button (native app shells) acts on the practice phone, like a back swipe
  useEffect(() => {
    const onSystemBack = (e: Event) => {
      e.preventDefault();
      if (status !== 'doing') return;
      const back = movesFrom(sim, phone, platform).find((m) => m.gesture === 'edge-back');
      if (back) onMove(back);
      else onMiss('nothing-there');
    };
    window.addEventListener(SYSTEM_BACK_EVENT, onSystemBack);
    return () => window.removeEventListener(SYSTEM_BACK_EVENT, onSystemBack);
  });

  const demo = showsDemo(ladder) ? next : null;
  const ring = showsHighlight(ladder) ? next : null;
  // one help line: the latest word hint, then what the ring or the finger is for
  const shown = hintsShown(ladder);
  const help = [
    shown > 0 ? say(current.hints[shown - 1], platform) : '',
    demo ? 'Watch the finger, then do the same.' : ring ? 'Start where the ring is.' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const nextLesson = catalogue.next(lesson.id);

  return (
    <main class="practice">
      <section class="coach" aria-labelledby="coach-task">
        <div class="coach-top">
          <span class="coach-lesson">
            Step {Math.min(stepNumber, totalSteps)} of {totalSteps}
            <span class="coach-lesson-title"> · {lesson.title}</span>
          </span>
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
          <button class="button button-stop" type="button" onClick={onStop}>
            <X size={22} aria-hidden /> Stop
          </button>
        </div>
        {status === 'done' ? (
          <div class="coach-done">
            <p id="coach-task" class="coach-task">
              <Check size={28} aria-hidden /> Lesson complete. Well done!
            </p>
            <div class="coach-actions">
              {nextLesson && (
                <button class="button button-primary" type="button" onClick={() => onOpenLesson(nextLesson.id)}>
                  Next lesson: {nextLesson.title}
                </button>
              )}
              <button class="button" type="button" onClick={onStop}>
                All lessons
              </button>
            </div>
          </div>
        ) : (
          <>
            <p id="coach-task" class="coach-task" data-testid="task">
              {say(current.say, platform)}
            </p>
            <div class="coach-help" aria-live="polite">
              {status === 'praise' && (
                <p class="coach-praise" data-testid="praise">
                  <Check size={24} aria-hidden /> Well done!
                </p>
              )}
              {status === 'doing' && note && <p class="coach-note">{note}</p>}
              {status === 'doing' && help && (
                <p class="coach-hint" data-testid="help">
                  <Lightbulb size={22} aria-hidden /> <span>{help}</span>
                </p>
              )}
            </div>
          </>
        )}
      </section>
      <div class="practice-stage">
        <SimPhone
          phone={phone}
          platform={platform}
          state={sim}
          onMove={onMove}
          onMiss={onMiss}
          highlight={ring}
          demo={demo}
          paused={status !== 'doing'}
        />
      </div>
    </main>
  );
}
