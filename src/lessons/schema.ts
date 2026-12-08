/**
 * Lessons, described as data.
 *
 * A lesson practises one skill through a few exercises. An exercise puts the practice phone in a
 * starting place and asks for one or more steps; each step names a goal (a screen to reach, a menu
 * item to choose, a photo to like). How to get there is never written down: the coach works it out
 * from the phone itself (see `solve` in `sim/state.ts`), so hints and demonstrations always start
 * from wherever the learner actually is, even after a detour.
 *
 * Text may be one string, or one per platform family (`ios`, `android`), optionally with a text
 * for one kind of navigation (`buttons`: a phone with three buttons needs no swipe) or one profile
 * (its id) that differs from its family's. `say` looks for the profile, then its navigation, then
 * its family. `{name}` placeholders are filled from the platform profile: {backSwipe},
 * {homeSwipe}, {homeBar}, {more}, {phone}.
 *
 * As with the app schema, the Zod schema is the source of truth for the types and is used by the
 * tests only, so it never reaches the shipped bundle.
 */
import { z } from 'zod';
import { PLATFORMS } from '../platform/profiles';

const id = z.string().regex(/^[a-z0-9-]+$/);

/** keys a text may vary by, besides the families: each profile's id, and each kind of navigation */
const VARIANT_KEYS = [...Object.keys(PLATFORMS), 'gestures', 'buttons'].filter((k) => k !== 'ios' && k !== 'android');

export const TextSchema = z.union([
  z.string(),
  z
    .object({
      ios: z.string(),
      android: z.string(),
      ...Object.fromEntries(VARIANT_KEYS.map((k) => [k, z.string().optional()])),
    })
    .strict(),
]);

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
  title: TextSchema,
  /** one line for the lesson list */
  summary: TextSchema,
  exercises: z.array(ExerciseSchema).min(1),
});

/** one text, or variants by family, by kind of navigation, or by profile (see `say`) */
export type Text = string | ({ ios: string; android: string } & { [variant: string]: string | undefined });
export type Step = z.infer<typeof StepSchema>;
export type Exercise = z.infer<typeof ExerciseSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
