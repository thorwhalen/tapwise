/**
 * Lesson texts for one platform: pick the text's variant for the profile, else for its kind of
 * navigation (`buttons`, `gestures`), else for its family (`ios`, `android`), and fill its
 * {placeholders} (`{backSwipe}`, `{homeSwipe}`, `{homeBar}`, `{more}`, `{phone}`) with the
 * platform's own words. An unknown placeholder is left as it is, so a test can find it.
 */
import type { PlatformProfile } from '../platform/profiles';
import type { Text } from './schema';

export function say(text: Text, platform: PlatformProfile): string {
  const raw = typeof text === 'string' ? text : (text[platform.id] ?? text[platform.nav] ?? text[platform.family]);
  const values: Record<string, string> = {
    ...platform.words,
    more: platform.moreGlyph,
    phone: platform.name,
  };
  return raw.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}
