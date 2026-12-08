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
import { APPS } from '../sim/apps';
import { SimPhone } from '../sim/SimPhone';
import { apply, HOME, makePhone, openAt, reached, solve, type Move, type SimState } from '../sim/state';
import { LESSONS, say } from '../lessons/catalogue';
import type { Exercise, Lesson } from '../lessons/schema';
import { DEFAULT_LADDER_CONFIG, demoRung, highlightRung, hintsShown, showsDemo, showsHighlight, startLadder, step as ladderStep } from '../coach/ladder';
import type { PlatformProfile } from '../platform/profiles';

const PHONE = makePhone(APPS);
/** how long "Well done" shows before the next step */
const PRAISE_MS = 1400;
/** how long a "nothing happened" note stays */
const NOTE_MS = 2500;

function startOf(exercise: Exercise): SimState {
  const { app, stack } = exercise.start;
  return app ? openAt(app, ...(stack ?? [PHONE.app(app).start])) : HOME;
}

function distance(state: SimState, goal: Parameters<typeof solve>[1], platform: PlatformProfile): number {
  return solve(state, goal, PHONE, platform)?.length ?? Number.POSITIVE_INFINITY;
}

/** The Hint button says what it will give next: a word hint, the ring, or the demonstration. */
function hintLabel(nextRung: number, ringRung: number): string {
  if (nextRung < ringRung) return 'Hint';
  return nextRung === ringRung ? 'Show me where' : 'Show me how';
}

export interface PracticeProps {
  lesson: Lesson;
  platform: PlatformProfile;
  onFinish: (lessonId: string) => void;
  onStop: () => void;
  onOpenLesson: (lessonId: string) => void;
  now?: () => number;
}

export function Practice({ lesson, platform, onFinish, onStop, onOpenLesson, now = () => Date.now() }: PracticeProps) {
  const [pos, setPos] = useState({ exercise: 0, step: 0 });
  const exercise = lesson.exercises[pos.exercise];
  const current = exercise.steps[pos.step];
  const [sim, setSim] = useState<SimState>(() => startOf(lesson.exercises[0]));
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
    () => (status === 'doing' ? (solve(sim, current.goal, PHONE, platform)?.[0] ?? null) : null),
    [sim, current, platform, status],
  );

  function advance() {
    const lastStep = pos.step + 1 >= exercise.steps.length;
    const lastExercise = pos.exercise + 1 >= lesson.exercises.length;
    if (lastStep && lastExercise) {
      setStatus('done');
      onFinish(lesson.id);
      return;
    }
    const nextPos = lastStep ? { exercise: pos.exercise + 1, step: 0 } : { exercise: pos.exercise, step: pos.step + 1 };
    const nextExercise = lesson.exercises[nextPos.exercise];
    if (lastStep) setSim(startOf(nextExercise));
    setPos(nextPos);
    setLadder(startLadder(nextExercise.steps[nextPos.step].hints.length, now()));
    setStatus('doing');
  }

  function onMove(move: Move) {
    const after = apply(sim, move.action, PHONE);
    setNote(null);
    if (reached(after, current.goal)) {
      setSim(after);
      setStatus('praise');
      return;
    }
    const closer = distance(after, current.goal, platform) < distance(sim, current.goal, platform);
    setSim(after);
    setLadder((l) => ladderStep(l, { type: closer ? 'progress' : 'miss', now: now() }));
  }

  function onMiss() {
    setNote('Nothing happens there. Try again.');
    setLadder((l) => ladderStep(l, { type: 'miss', now: now() }));
  }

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
  const nextLesson = LESSONS[LESSONS.findIndex((l) => l.id === lesson.id) + 1];

  return (
    <main class="practice">
      <section class="coach" aria-labelledby="coach-task">
        <div class="coach-top">
          <span class="coach-lesson">
            Step {Math.min(stepNumber, totalSteps)} of {totalSteps} · {lesson.title}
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
          <button class="button button-quiet" type="button" onClick={onStop}>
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
          phone={PHONE}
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
