import { expect, test, type Page } from '@playwright/test';
import { openLesson, phone, tapKey } from './gestures';

/** Every control in the practice phone has a role and a name a screen reader can say. */
async function unnamedControls(page: Page): Promise<string[]> {
  return phone(page).evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>('[data-key]:not([data-key="drawer"]), [data-zone]:not([aria-hidden="true"])')]
      .filter((el) => {
        const role = el.getAttribute('role');
        const named = el.getAttribute('aria-label') || el.innerText?.trim();
        // a button must be reachable by keyboard and a screen reader, not just named
        return !role || !named || (role === 'button' && el.tabIndex !== 0);
      })
      .map((el) => el.dataset.key ?? el.dataset.zone!),
  );
}

/** Every control of the app itself (not the pretend phone) is at least 44 px each way. */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a, input, [role="radio"]')]
      .filter((el) => !el.closest('[data-testid="practice-phone"]') && el.offsetParent !== null)
      .filter((el) => {
        const target = el.tagName === 'INPUT' ? (el.closest('label') ?? el) : el;
        const r = target.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      })
      .map((el) => `${el.tagName.toLowerCase()}: ${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}`),
  );
}

test('practice phone controls all have a role and a name', async ({ page }) => {
  await openLesson(page, 'tap');
  expect(await unnamedControls(page)).toEqual([]);
  await tapKey(page, 'app:messages');
  expect(await unnamedControls(page)).toEqual([]);
});

test('a screen reader or keyboard press on a control counts as a tap', async ({ page }) => {
  await openLesson(page, 'tap');
  await expect(page.getByTestId('task')).toBeFocused();
  const messages = phone(page).locator('[data-key="app:messages"]');
  await messages.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('praise')).toBeVisible();
  // an assistive "click" has no pointer behind it (detail 0)
  await expect(page.getByTestId('task')).toContainText('Sam');
  await phone(page).locator('[data-key="row:chat-sam"]').first().evaluate((el) => (el as HTMLElement).click());
  await expect(page.getByTestId('praise')).toBeVisible();
});

for (const path of ['./', './#/settings']) {
  test(`every control is at least 44 px (${path})`, async ({ page }) => {
    await page.goto(path);
    expect(await smallTargets(page)).toEqual([]);
  });
}

test('every control in a lesson is at least 44 px', async ({ page }) => {
  await openLesson(page, 'tap');
  expect(await smallTargets(page)).toEqual([]);
});

test('with reduced motion, "Show me how" still shows the path, standing still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLesson(page, 'back-swipe');
  const hint = page.getByTestId('hint');
  while (await hint.isVisible()) await hint.click();
  await expect(phone(page).locator('.sim-finger')).toBeVisible();
  await expect(phone(page).locator('.sim-trail')).toBeVisible();
  const anim = await phone(page).locator('.sim-finger').evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe('none');
});
