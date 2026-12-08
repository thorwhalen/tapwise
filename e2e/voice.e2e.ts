import { expect, test, type Page } from '@playwright/test';
import { LESSONS } from '../src/lessons/builtin';
import { openLesson } from './gestures';

test.afterEach(async ({ page }) => {
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('tapwise:')) localStorage.removeItem(k);
  });
});

/** The voice clips the page asks the host for. */
function clipRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/voice/clips/')) urls.push(r.url());
  });
  return urls;
}

test('instructions are read only on a tap, unless reading aloud by itself is turned on', async ({ page }) => {
  const clips = clipRequests(page);
  await openLesson(page, 'tap');
  await page.waitForTimeout(800);
  expect(clips).toHaveLength(0);
  await page.getByTestId('read-aloud').click();
  await expect.poll(() => clips.length).toBeGreaterThan(0);

  // turn it on in Settings: it is off at first, and the choice is kept on the device
  await page.goto('./#/settings');
  const toggle = page.getByTestId('auto-read');
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.reload();
  await expect(page.getByTestId('auto-read')).toBeChecked();

  // another lesson, whose first line is not on the device yet
  const before = clips.length;
  await openLesson(page, LESSONS[1].id);
  await expect.poll(() => clips.length).toBeGreaterThan(before);
});

test('a clip is fetched once and then kept on the device', async ({ page }) => {
  const clips = clipRequests(page);
  await openLesson(page, 'tap');
  await page.getByTestId('read-aloud').click();
  await expect.poll(() => clips.length).toBeGreaterThan(0);
  const first = clips.length;
  await expect
    .poll(() => page.evaluate(async () => (await (await caches.open('tapwise.voice.v1')).keys()).length))
    .toBeGreaterThan(0);
  await page.getByTestId('read-aloud').click();
  await page.waitForTimeout(800);
  expect(clips.length).toBe(first);
});

test('Test sound plays both voices and says how it went', async ({ page }) => {
  await page.goto('./#/settings');
  await page.getByTestId('test-sound').click();
  await expect(page.getByTestId('sound-check')).toContainText('Recorded voice: played', { timeout: 20_000 });
});
