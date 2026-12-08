// Perform gestures on the practice phone the way a person would: press, move, lift.
// Mouse pointers by default (every browser), and real touch points through Chromium's DevTools
// protocol for the tests that must prove touch works (WebKit cannot synthesise a touch drag).
import { expect, type Locator, type Page } from '@playwright/test';

export const phone = (page: Page) => page.getByTestId('practice-phone');

/** Open a lesson from Home and wait for the practice phone. */
export async function openLesson(page: Page, id: string) {
  await page.goto('./');
  await page.getByTestId(`lesson-${id}`).click();
  await expect(phone(page)).toBeVisible();
}

async function box(l: Locator) {
  const b = await l.boundingBox();
  if (!b) throw new Error('element has no box (not visible?)');
  return b;
}

export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

export async function tapAt(page: Page, at: { x: number; y: number }) {
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.up();
}

export async function tapKey(page: Page, key: string) {
  const b = await box(phone(page).locator(`[data-key="${key}"]`).first());
  await tapAt(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
}

export async function doubleTapKey(page: Page, key: string) {
  const b = await box(phone(page).locator(`[data-key="${key}"]`).first());
  const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await tapAt(page, at);
  await tapAt(page, at);
}

export async function swipeKey(page: Page, key: string, dir: 'left' | 'right' | 'up' | 'down') {
  const b = await box(phone(page).locator(`[data-key="${key}"]`).first());
  const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const d = Math.min(b.width, 200) * 0.6;
  const offset = { left: [-d, 0], right: [d, 0], up: [0, -d], down: [0, d] }[dir];
  await drag(page, { x: c.x - offset[0] / 2, y: c.y - offset[1] / 2 }, { x: c.x + offset[0] / 2, y: c.y + offset[1] / 2 });
}

/** Slide in from the left edge of the practice phone. */
export async function edgeBack(page: Page) {
  const b = await box(phone(page));
  const y = b.y + b.height / 2;
  await drag(page, { x: b.x + 10, y }, { x: b.x + b.width * 0.65, y });
}

/** Slide up from the bar at the bottom of the practice phone. */
export async function homeSwipe(page: Page) {
  const b = await box(phone(page).locator('.sim-homebar'));
  const x = b.x + b.width / 2;
  await drag(page, { x, y: b.y + b.height / 2 }, { x, y: b.y - 220 });
}

/** Scroll the list on the practice phone with the wheel. */
export async function scrollList(page: Page, dir: 'up' | 'down') {
  const b = await box(phone(page).locator('[data-scroll]').first());
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.wheel(0, dir === 'up' ? 400 : -400);
  await page.waitForTimeout(250);
}

/** A real one-finger touch drag through Chromium's DevTools protocol. */
export async function touchDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const cdp = await page.context().newCDPSession(page);
  const point = (x: number, y: number) => [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from.x, from.y) });
  for (let i = 1; i <= 12; i++) {
    const x = from.x + ((to.x - from.x) * i) / 12;
    const y = from.y + ((to.y - from.y) * i) / 12;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(x, y) });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** Do what the demonstration finger shows. */
export async function perform(page: Page, gesture: string, key: string) {
  switch (gesture) {
    case 'tap':
      return tapKey(page, key);
    case 'doubletap':
      return doubleTapKey(page, key);
    case 'swipe-left':
      return swipeKey(page, key, 'left');
    case 'swipe-right':
      return swipeKey(page, key, 'right');
    case 'edge-back':
      return edgeBack(page);
    case 'home-swipe':
      return homeSwipe(page);
    case 'scroll-up':
      return scrollList(page, 'up');
    case 'scroll-down':
      return scrollList(page, 'down');
    default:
      throw new Error(`cannot perform "${gesture}"`);
  }
}

/** A real touch held for `holdMs` at the middle of an element (a slow tap, or a long press). */
export async function touchHold(page: Page, key: string, holdMs: number) {
  const b = await box(phone(page).locator(`[data-key="${key}"]`).first());
  const p = [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p });
  await page.waitForTimeout(holdMs);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
