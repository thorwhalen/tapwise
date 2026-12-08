import { expect, test, type Page } from '@playwright/test';
import { LESSONS } from '../src/lessons/builtin';
import { drag, edgeBack, perform, phone, tapKey, touchDrag, touchHold } from './gestures';

/** Keep the tests' storage to this app's own keys. */
test.afterEach(async ({ page }) => {
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('tapwise:')) localStorage.removeItem(k);
  });
});

async function openLesson(page: Page, id: string) {
  await page.goto('./');
  await page.getByTestId(`lesson-${id}`).click();
  await expect(phone(page)).toBeVisible();
}

/**
 * Finish a lesson by asking for help until the finger demonstrates the next move, then doing it.
 * This runs the whole loop: hints, ring, demonstration, gestures, the phone's response, praise.
 */
async function finishWithDemos(page: Page) {
  for (let moves = 0; moves < 40; moves++) {
    if (await page.getByText('Lesson complete').isVisible()) return;
    await page.getByTestId('praise').waitFor({ state: 'hidden' });
    if (await page.getByText('Lesson complete').isVisible()) return;
    const finger = page.getByTestId('demo-finger');
    for (let asks = 0; asks < 6 && !(await finger.isVisible()); asks++) {
      await page.getByTestId('hint').click();
    }
    await expect(finger).toBeVisible();
    const gesture = (await finger.getAttribute('data-demo-gesture'))!;
    const key = (await finger.getAttribute('data-demo-key'))!;
    await perform(page, gesture, key);
    await page.waitForTimeout(150);
  }
  throw new Error('lesson did not finish in 40 moves');
}

test('the home screen lists every lesson and offers the app for both phones', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'tapwise' })).toBeVisible();
  for (const l of LESSONS) await expect(page.getByTestId(`lesson-${l.id}`)).toBeVisible();
  await expect(page.getByTestId('get-iphone')).toContainText('Add to Home Screen');
  const apk = page.getByTestId('apk');
  await expect(apk).toHaveAttribute('href', /\/releases\/latest\/download\/tapwise\.apk$/);
  await expect(page.getByTestId('testflight')).toHaveCount(0);
});

test('a first lesson by tapping, with praise and a finished mark', async ({ page }) => {
  await openLesson(page, 'tap');
  await expect(page.getByTestId('task')).toContainText('Messages');
  await tapKey(page, 'app:messages');
  await expect(page.getByTestId('praise')).toBeVisible();
  await expect(page.getByTestId('task')).toContainText('Sam');
  await tapKey(page, 'row:chat-sam');
  await expect(page.getByText('Lesson complete')).toBeVisible();
  await page.getByRole('button', { name: 'All lessons' }).click();
  await expect(page.getByTestId('lesson-tap')).toContainText('Done');
  await expect(page.getByRole('button', { name: /Continue: Go back/ })).toBeVisible();
});

test('help climbs from words to a ring to a demonstration', async ({ page }) => {
  await openLesson(page, 'menu');
  const hint = page.getByTestId('hint');
  await expect(hint).toHaveText(/Hint/);
  await hint.click();
  await expect(page.getByTestId('help')).toContainText('three short lines');
  await expect(hint).toHaveText(/Show me where/);
  await hint.click();
  await expect(page.getByTestId('hint-ring')).toBeVisible();
  await expect(hint).toHaveText(/Show me how/);
  await hint.click();
  const finger = page.getByTestId('demo-finger');
  await expect(finger).toHaveAttribute('data-demo-key', 'menu');
  await expect(finger).toHaveAttribute('data-demo-gesture', 'tap');
  await expect(hint).toHaveCount(0);
});

test('two moves that do nothing bring a hint on their own', async ({ page }) => {
  await openLesson(page, 'menu');
  const b = (await phone(page).boundingBox())!;
  for (let i = 0; i < 2; i++) {
    await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.8);
    await page.waitForTimeout(100);
  }
  await expect(page.getByTestId('help')).toBeVisible();
});

test('going back with an edge swipe when there is no Back button', async ({ page }) => {
  await openLesson(page, 'back-swipe');
  await expect(phone(page).locator('[data-key="back"]')).toHaveCount(0);
  await edgeBack(page);
  await expect(phone(page)).toHaveAttribute('data-screen', 'albums');
  await expect(page).toHaveURL(/#\/lesson\/back-swipe$/);
});

test('a real touch swipe from the edge goes back too', async ({ page }) => {
  await openLesson(page, 'back-swipe');
  const b = (await phone(page).boundingBox())!;
  const y = b.y + b.height / 2;
  await touchDrag(page, { x: b.x + 10, y }, { x: b.x + b.width * 0.7, y });
  await expect(phone(page)).toHaveAttribute('data-screen', 'albums');
});

for (const lesson of LESSONS) {
  test(`lesson "${lesson.title}" can be finished by following the demonstrations`, async ({ page }) => {
    await openLesson(page, lesson.id);
    await finishWithDemos(page);
    await expect(page.getByText('Lesson complete')).toBeVisible();
  });
}

test('an Android phone shows its own "more" dots and back arrow', async ({ page }) => {
  await page.goto('./#/settings');
  await page.getByText('an Android phone', { exact: true }).click();
  await page.goto('./#/lesson/more');
  await tapKey(page, 'row:mail-pharmacy');
  await expect(phone(page).locator('[data-key="more"]')).toHaveText('⋮');
  await expect(phone(page).locator('[data-key="back"]')).toHaveText('←');
});

for (const id of ['back-swipe', 'home', 'find-your-way']) {
  test(`on a phone with three buttons, lesson "${id}" is finished with the buttons at the bottom`, async ({ page }) => {
    await page.goto('./#/settings');
    await page.getByText('an Android phone with three buttons at the bottom').click();
    await page.goto('./');
    await expect(page.getByTestId('lesson-back-swipe')).toContainText('Use the Back button at the bottom');
    await openLesson(page, id);
    await expect(phone(page).locator('[data-key="nav:back"]')).toBeVisible();
    await expect(phone(page).locator('[data-zone]')).toHaveCount(0);
    await finishWithDemos(page);
  });
}

test('Leave returns home, and Back from a lesson does not leave the app', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('lesson-swipe').click();
  await page.getByRole('button', { name: 'Leave' }).click();
  await expect(page.getByRole('heading', { name: 'tapwise' })).toBeVisible();
  await page.getByTestId('lesson-swipe').click();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'tapwise' })).toBeVisible();
});

test('larger text applies everywhere, the practice phone included', async ({ page }) => {
  const labelSize = async () => {
    await openLesson(page, 'tap');
    const px = await phone(page).locator('.sim-app-label').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    await page.getByRole('button', { name: 'Leave' }).click();
    return px;
  };
  const before = await labelSize();
  await page.getByRole('button', { name: 'Text size' }).click();
  await page.getByText('Largest').click();
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'largest');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'largest');
  expect(await labelSize()).toBeGreaterThan(before * 1.2);
});

test('a slow double tap still counts as a double tap', async ({ page }) => {
  await openLesson(page, 'double-tap');
  const finger = page.getByTestId('demo-finger');
  for (let asks = 0; asks < 6 && !(await finger.isVisible()); asks++) await page.getByTestId('hint').click();
  // get to the first double tap by following the demonstrations
  for (let moves = 0; moves < 10 && (await finger.getAttribute('data-demo-gesture')) !== 'doubletap'; moves++) {
    await perform(page, (await finger.getAttribute('data-demo-gesture'))!, (await finger.getAttribute('data-demo-key'))!);
    await page.getByTestId('praise').waitFor({ state: 'hidden' });
    for (let asks = 0; asks < 6 && !(await finger.isVisible()); asks++) await page.getByTestId('hint').click();
  }
  const key = (await finger.getAttribute('data-demo-key'))!;
  await touchHold(page, key, 300);
  await page.waitForTimeout(250);
  await touchHold(page, key, 300);
  await expect(page.getByTestId('praise')).toBeVisible();
});

test('a touch held a little long still counts as a tap', async ({ page }) => {
  await openLesson(page, 'tap');
  await touchHold(page, 'app:messages', 1000);
  await expect(page.getByTestId('praise')).toBeVisible();
});

test('leaving part-way and coming back carries on at the same step', async ({ page }) => {
  await openLesson(page, 'tap');
  await tapKey(page, 'app:messages');
  await expect(page.getByTestId('task')).toContainText('Sam');
  await page.getByRole('button', { name: 'Leave' }).click();
  await page.getByTestId('lesson-tap').click();
  await expect(page.getByTestId('task')).toContainText('Sam');
  await expect(page.getByTestId('note')).toContainText('carrying on where you left off');
});

test('going somewhere else is no harm: the step can be started again', async ({ page }) => {
  await openLesson(page, 'tap');
  await tapKey(page, 'app:photos');
  await expect(page.getByTestId('note')).toContainText('No harm done');
  await expect(phone(page)).toHaveAttribute('data-app', 'photos');
  await page.getByTestId('restart-step').click();
  await expect(phone(page)).toHaveAttribute('data-app', 'home');
  await expect(page.getByTestId('restart-step')).toBeHidden();
});

test('a back swipe that starts too far in gets a "nearly" note', async ({ page }) => {
  await openLesson(page, 'back-swipe');
  const b = (await phone(page).boundingBox())!;
  const y = b.y + b.height / 2;
  await drag(page, { x: b.x + 70, y }, { x: b.x + b.width * 0.8, y });
  await expect(page.getByTestId('note')).toContainText('Start the slide right at the edge');
});

test('the practice phone stays put while help appears, even at the largest text', async ({ page }) => {
  await page.goto('./#/settings');
  await page.getByText('Largest').click();
  await openLesson(page, 'back-swipe');
  const top = async () => (await phone(page).boundingBox())!.y;
  const before = await top();
  for (let i = 0; i < 4; i++) {
    if (await page.getByTestId('hint').isVisible()) await page.getByTestId('hint').click();
    await page.waitForTimeout(200);
    expect(Math.abs((await top()) - before)).toBeLessThan(2);
  }
});

test('every icon in the web manifest is there', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifestUrl = new URL(href!, page.url()).href;
  const manifest = await (await request.get(manifestUrl)).json();
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  for (const icon of manifest.icons) {
    const res = await request.get(new URL(icon.src, manifestUrl).href);
    expect(res.status(), icon.src).toBe(200);
    expect(res.headers()['content-type']).toContain(icon.type);
  }
});

test('opens with no connection after one visit', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'tapwise' })).toBeVisible();
  await page.getByTestId('lesson-tap').click();
  await expect(phone(page)).toBeVisible();
  await context.setOffline(false);
});

test('breaks no content-security rule', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text());
  });
  await openLesson(page, 'double-tap');
  for (let asks = 0; asks < 4; asks++) await page.getByTestId('hint').click(); // words, ring, finger
  await expect(page.getByTestId('demo-finger')).toBeVisible();
  await page.waitForTimeout(500);
  expect(violations).toEqual([]);
});
