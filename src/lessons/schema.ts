/**
 * Lessons, described as data.
 *
 * A lesson practises one skill through a few exercises. An exercise puts the practice phone in a
 * starting place and asks for one or more steps; each step names a goal (a screen to reach, a menu
 * item to choose, a photo to like). How to get there is never written down: the coach works it out
 * from the phone itself (see `solve` in `sim/state.ts`), so hints and demonstrations always start
 * from wherever the learner actually is, even after a detour.
 *
 * Text may be one string, or one per platform family (`ios`, `android`), optionally with a text for
 * one profile that differs from its family's (`'android-buttons'`: a phone with three buttons
 * needs no swipe). `{name}` placeholders are filled from the platform profile: {backSwipe},
 * {homeSwipe}, {homeBar}, {more}, {phone}.
 *
 * As with the app schema, the Zod schema is the source of truth for the types and is used by the
 * tests only, so it never reaches the shipped bundle.
 */
import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9-]+$/);

export const TextSchema = z.union([z.string(), z.object({ ios: z.string(), android: z.string() }).catchall(z.string())]);

export const GoalSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('at'), app: id.nullable(), screen: id.optional() }),
  z.object({ kind: z.literal('overlay'), overlay: z.enum(['drawer', 'more']) }),
  z.object({ kind: z.literal('chose'), item: id }),
  z.object({ kind: z.literal('liked'), photo: id }),
  z.object({ kind: z.literal('photo'), strip: id, index: z.number().int().min(0) }),
]);

export const StepSchema = z.object({
  /** the task, in one or two short sentences */
  say: TextSchema,
  goal: GoalSchema,
  /** word hints, gentlest first; the coach shows them before highlighting and demonstrating */
  hints: z.array(TextSchema).min(1),
});

export const ExerciseSchema = z.object({
  /** where the practice phone starts: an app and its stack of screens, or the home screen */
  start: z.object({ app: id.nullable(), stack: z.array(id).min(1).optional() }),
  steps: z.array(StepSchema).min(1),
});

export const LessonSchema = z.object({
  id,
  title: z.string(),
  /** one line for the lesson list */
  summary: TextSchema,
  exercises: z.array(ExerciseSchema).min(1),
});

export type Text = z.infer<typeof TextSchema>;
export type Step = z.infer<typeof StepSchema>;
export type Exercise = z.infer<typeof ExerciseSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
