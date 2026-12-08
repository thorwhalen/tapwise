/**
 * The simulated phone's apps, described as data.
 *
 * An app is a set of screens plus the navigation furniture real apps use: a bar of tabs (at the
 * bottom, or a rail at the side), tabs along the top of a screen, a side menu behind a "three
 * lines" button, and a "more" menu behind a "three dots" button. A screen holds simple blocks:
 * text, rows that open another screen, and photos you swipe through.
 *
 * These Zod schemas are the single source of truth: the TypeScript types are inferred from them,
 * and the tests validate every built-in app against them. App code imports only the types, so the
 * schema library never reaches the shipped bundle. For the same reason no field has a schema
 * default: an absent optional field means its natural default (no menu, no tabs, a back button).
 */
import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9-]+$/, 'ids are lower-case words joined by hyphens');

export const IconSchema = z.enum([
  'home',
  'search',
  'library',
  'browse',
  'star',
  'heart',
  'settings',
  'person',
  'mail',
  'send',
  'help',
  'bookmark',
  'clock',
  'music',
  'leaf',
  'cake',
  'soup',
  'chat',
  'image',
  'newspaper',
  'chef',
]);

export const LinkSchema = z.object({
  label: z.string(),
  screen: id,
  icon: IconSchema.optional(),
});

export const MenuItemSchema = z.object({
  /** stable id, used by goals ("chose share") */
  id,
  label: z.string(),
  /** a screen to open; without one, choosing the item just closes the menu */
  screen: id.optional(),
});

export const PhotoSchema = z.object({
  id,
  label: z.string(),
  /** a CSS colour or gradient that stands in for the picture */
  paint: z.string(),
});

export const BlockSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), text: z.string() }),
  z.object({ kind: z.literal('heading'), text: z.string() }),
  z.object({ kind: z.literal('row'), label: z.string(), sub: z.string().optional(), to: id }),
  z.object({ kind: z.literal('photos'), id, photos: z.array(PhotoSchema).min(1) }),
]);

export const ScreenSchema = z.object({
  id,
  title: z.string(),
  /** "button": a visible back button when there is somewhere to go back to; "hidden": none, a gesture is the only way */
  back: z.enum(['button', 'hidden']).optional(),
  /** show the "three lines" button that opens the app's side menu */
  menu: z.boolean().optional(),
  /** items of the "three dots" menu; none means no button */
  more: z.array(MenuItemSchema).optional(),
  /** id of the app's top-tab group this screen belongs to */
  topTabs: id.optional(),
  body: z.array(BlockSchema).optional(),
});

export const AppSchema = z.object({
  id,
  name: z.string(),
  /** the picture on the home-screen icon */
  icon: IconSchema,
  /** the icon's background colour */
  colour: z.string(),
  /** the screen the app opens on */
  start: id,
  tabBar: z
    .object({
      position: z.enum(['bottom', 'side']).optional(),
      tabs: z.array(LinkSchema).min(2).max(5),
    })
    .optional(),
  /** groups of tabs along the top of a screen, by id */
  topTabs: z.record(id, z.array(LinkSchema).min(2)).optional(),
  /** the side menu ("three lines") */
  drawer: z.array(LinkSchema).optional(),
  screens: z.array(ScreenSchema).min(1),
});

export type Icon = z.infer<typeof IconSchema>;
export type Link = z.infer<typeof LinkSchema>;
export type MenuItem = z.infer<typeof MenuItemSchema>;
export type Photo = z.infer<typeof PhotoSchema>;
export type Block = z.infer<typeof BlockSchema>;
export type Screen = z.infer<typeof ScreenSchema>;
export type App = z.infer<typeof AppSchema>;
