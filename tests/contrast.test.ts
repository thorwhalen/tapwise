// Text colours meet WCAG AAA (7:1) for body text and AA (4.5:1) for the rest, in both themes.
// Reads the colour tokens straight from the theme, so a colour change is checked here.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8');

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** [text, background, minimum ratio] */
const PAIRS: Array<[string, string, number]> = [
  ['foreground', 'background', 7],
  ['foreground', 'card', 7],
  ['foreground', 'muted', 7],
  ['muted-foreground', 'background', 7],
  ['muted-foreground', 'card', 7],
  ['primary-foreground', 'primary', 4.5],
  ['primary', 'background', 4.5],
  ['brand', 'background', 3], // the hint's bulb and the ring: graphics, 3:1
  ['border', 'background', 3], // control outlines: 3:1
];

describe.each([':root', '.dark'])('theme %s', (selector) => {
  const t = tokens(selector);
  it.each(PAIRS)('%s on %s is at least %d:1', (fg, bg, min) => {
    expect(t[fg], fg).toBeDefined();
    expect(t[bg], bg).toBeDefined();
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
  });
});
