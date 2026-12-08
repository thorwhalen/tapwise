/**
 * The hint ladder: how much help the coach gives on the current step.
 *
 * Help rises one rung at a time and never falls within a step:
 *
 *   rung 0           the task only
 *   rungs 1..n       the step's word hints, one more per rung
 *   rung n+1         a ring around the place to touch
 *   rung n+2         a demonstration: a finger shows the move, again and again, until it is done
 *
 * It rises when the learner asks (the Hint button), after `missesPerRung` moves that do not help,
 * or after `idleMs` without progress. A helpful move resets the miss count and the idle clock but
 * does not lower the rung: help that was needed once stays until the step is done (errorless
 * learning: never take the support away mid-task).
 */

export interface LadderConfig {
  missesPerRung: number;
  idleMs: number;
}

export const DEFAULT_LADDER_CONFIG: LadderConfig = Object.freeze({ missesPerRung: 2, idleMs: 20_000 });

export interface Ladder {
  rung: number;
  /** number of word hints of the step (rungs 1..wordHints) */
  wordHints: number;
  misses: number;
  /** time of the last progress or rung change, in ms */
  since: number;
}

export type LadderEvent =
  | { type: 'ask'; now: number }
  | { type: 'miss'; now: number }
  | { type: 'progress'; now: number }
  | { type: 'tick'; now: number };

export function startLadder(wordHints: number, now: number): Ladder {
  return { rung: 0, wordHints, misses: 0, since: now };
}

export const highlightRung = (l: Ladder) => l.wordHints + 1;
export const demoRung = (l: Ladder) => l.wordHints + 2;

/** How many word hints to show. */
export const hintsShown = (l: Ladder) => Math.min(l.rung, l.wordHints);
export const showsHighlight = (l: Ladder) => l.rung >= highlightRung(l);
export const showsDemo = (l: Ladder) => l.rung >= demoRung(l);

function up(l: Ladder, now: number): Ladder {
  return { ...l, rung: Math.min(l.rung + 1, demoRung(l)), misses: 0, since: now };
}

export function step(l: Ladder, e: LadderEvent, config: LadderConfig = DEFAULT_LADDER_CONFIG): Ladder {
  switch (e.type) {
    case 'ask':
      return up(l, e.now);
    case 'progress':
      return { ...l, misses: 0, since: e.now };
    case 'miss': {
      const misses = l.misses + 1;
      return misses >= config.missesPerRung ? up(l, e.now) : { ...l, misses };
    }
    case 'tick':
      return e.now - l.since >= config.idleMs && l.rung < demoRung(l) ? up(l, e.now) : l;
  }
}
