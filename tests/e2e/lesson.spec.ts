import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { LESSON_LINES } from '../../src/content/lesson';
import { LESSON_STEPS } from '../../src/content/lessonSteps';
import type { Question } from '../../src/lesson/types';

/**
 * The workshop lesson in a real browser (production build). `?dev=1&lessonSpeed=40` runs the
 * lesson's clock 40× faster with no voice, so a full walkthrough fits in a test; everything the
 * learner does goes through the real controls.
 */

const FAST = '/?dev=1&lessonSpeed=40';
const line = (id: string) => (LESSON_LINES as Record<string, string>)[id]!;

test.skip(({ isMobile }) => isMobile, 'Phones held upright get the rotate notice (own test below).');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function enterLesson(page: Page, url = FAST) {
  await page.goto(url);
  await page.getByTestId('start').click();
  await page.getByTestId('skip-intro').click();
  await expect(page.getByTestId('lesson')).toBeVisible();
}

async function jump(page: Page, id: string) {
  await page.getByTestId('dev-jump').click();
  if (!(await page.getByTestId('dev-lesson-steps').isVisible())) await page.getByTestId('dev-lesson').click();
  await page.getByTestId(`dev-lesson-${id}`).click();
  await expect(page.getByTestId('lesson')).toHaveAttribute('data-step', id);
}

const questionsOf = (id: string): Question[] => LESSON_STEPS.find((s) => s.id === id)!.beats.flatMap((b) => (b.b === 'ask' ? [b.q] : []));
const enabled = async (page: Page, testId: string) => {
  const el = page.getByTestId(testId).first();
  return (await el.isVisible().catch(() => false)) && (await el.isEnabled().catch(() => false));
};

/** Answer whatever the lesson is asking right now, correctly, with the real controls. */
async function actOnce(page: Page): Promise<boolean> {
  const id = (await page.getByTestId('lesson').getAttribute('data-step').catch(() => null)) ?? '';
  for (const button of ['lesson-open', 'lesson-next', 'lesson-action', 'lesson-collect']) {
    if (await enabled(page, button)) {
      await page.getByTestId(button).click();
      return true;
    }
  }
  const qs = questionsOf(id);
  if (await enabled(page, 'lesson-check')) {
    const twoBoxes = (await page.locator('[data-box="d"]').count()) > 0;
    const q = qs.find((x) => x.kind === 'entry' && x.fields.includes('d') === twoBoxes);
    if (!q || q.kind !== 'entry') throw new Error(`no entry question for ${id}`);
    // Keyboard entry: top number, then the bottom box (it becomes active by itself).
    await page.keyboard.type(String(q.expect[0]));
    if (q.fields.includes('d')) await page.keyboard.type(String(q.expect[1]));
    await page.getByTestId('lesson-check').click();
    return true;
  }
  if (await enabled(page, 'lesson-picker')) {
    const q = qs.find((x) => x.kind === 'pick');
    if (!q || q.kind !== 'pick') throw new Error(`no pick question for ${id}`);
    await page.getByTestId(`lesson-band-${q.expect}`).click();
    await page.getByTestId('lesson-pick-check').click();
    return true;
  }
  const choice = qs.find((x) => x.kind === 'choice');
  if (choice && choice.kind === 'choice') {
    const pick = choice.correct ?? choice.options[0]!.id;
    if (await enabled(page, `lesson-choice-${pick}`)) {
      await page.getByTestId(`lesson-choice-${pick}`).click();
      return true;
    }
  }
  const cards = qs.find((x) => x.kind === 'cards');
  if (cards && cards.kind === 'cards') {
    for (const c of cards.correct) {
      const el = page.getByTestId(`lesson-card-${c}`);
      if ((await enabled(page, `lesson-card-${c}`)) && (await el.getAttribute('data-state')) !== 'right') {
        await el.click();
        return true;
      }
    }
  }
  const sortCard = page.locator('[data-testid^="lesson-sort-pair"]').first();
  if ((await sortCard.isVisible().catch(() => false)) && (await sortCard.isEnabled().catch(() => false))) {
    // The card's label reads "a over b and c over d": like fractions share the bottom number.
    const [, , aDen, , bDen] = (await sortCard.getAttribute('aria-label'))!.match(/(\d+) over (\d+) and (\d+) over (\d+)/)!;
    await sortCard.click();
    await page.getByTestId(aDen === bDen ? 'lesson-tray-like' : 'lesson-tray-unlike').click();
    return true;
  }
  return false;
}

test('the whole lesson: every state in order, answered through the real controls, one handoff', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await enterLesson(page);
  const seen: string[] = [];
  const deadline = Date.now() + 220_000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('tutorial').isVisible().catch(() => false)) break;
    const id = await page.getByTestId('lesson').getAttribute('data-step').catch(() => null);
    if (id && seen[seen.length - 1] !== id) seen.push(id);
    if (id === 'S52') {
      // Seven cards, one at a time, each counted once.
      const count = Number((await page.getByTestId('lesson-spellbook').getAttribute('data-count').catch(() => '0')) ?? 0);
      expect(count).toBeLessThanOrEqual(7);
    }
    const acted = await actOnce(page);
    await page.waitForTimeout(acted ? 160 : 90);
  }
  await expect(page.getByTestId('tutorial')).toBeVisible();
  await expect(page.getByTestId('lesson')).toHaveCount(0);
  expect(seen).toEqual(LESSON_STEPS.map((s) => s.id));
  expect(errors).toEqual([]);
});

test('wrong answers get targeted hints in the bubble, then more help; nothing advances unanswered', async ({ page }) => {
  await enterLesson(page);
  await jump(page, 'S7');
  await expect(page.getByTestId('lesson-check')).toBeEnabled();
  // Blank: neutral guidance, not a miss.
  await page.getByTestId('lesson-check').click();
  await expect(page.getByTestId('speech-bubble').last()).toContainText(line('ls-inc'));
  await expect(page.getByTestId('lesson-feedback')).toHaveCount(0);
  // Wrong numerator: the numerator hint, with a "Try again" icon chip (not colour alone).
  await expect(page.getByTestId('lesson-check')).toBeEnabled();
  await page.keyboard.type('48');
  await page.getByTestId('lesson-check').click();
  await expect(page.getByTestId('lesson-feedback')).toHaveAttribute('data-kind', 'retry');
  await expect(page.getByTestId('speech-bubble').last()).toContainText(line('ls-s7n'));
  // Second miss: Willa numbers the parts.
  await expect(page.getByTestId('lesson-check')).toBeEnabled();
  await page.getByTestId('lesson-label-tube8-n').click();
  await page.keyboard.type('5');
  await page.getByTestId('lesson-label-tube8-d').click();
  await page.keyboard.type('8');
  await page.getByTestId('lesson-check').click();
  await expect(page.getByTestId('speech-bubble').last()).toContainText(line('ls-count'));
  await expect(page.locator('.lv__count')).toHaveCount(8);
  // Waiting does not move the lesson on.
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('lesson')).toHaveAttribute('data-step', 'S7');
  // Right answer (the keypad's own keys this time).
  await expect(page.getByTestId('lesson-check')).toBeEnabled();
  await page.getByTestId('lesson-label-tube8-n').click();
  await page.getByTestId('key-3').click();
  await page.getByTestId('lesson-label-tube8-d').click();
  await page.getByTestId('key-8').click();
  await page.getByTestId('lesson-check').click();
  await expect(page.getByTestId('lesson-feedback')).toHaveAttribute('data-kind', 'ok');
  await expect(page.getByTestId('lesson-next')).toBeVisible();
});

test('equivalent and unreduced answers are recognised but the requested form is required', async ({ page }) => {
  await enterLesson(page);
  await jump(page, 'S37');
  await expect(page.getByTestId('lesson-check')).toBeEnabled();
  await page.keyboard.type('14');
  await page.getByTestId('lesson-check').click();
  await expect(page.getByTestId('speech-bubble').last()).toContainText(line('ls-s37eq'));
  await jump(page, 'S50');
  await expect(page.getByTestId('lesson-check')).toBeEnabled();
  await page.keyboard.type('68');
  await page.getByTestId('lesson-check').click();
  await expect(page.getByTestId('speech-bubble').last()).toContainText(line('ls-s50more'));
  await expect(page.getByTestId('lesson')).toHaveAttribute('data-step', 'S50');
});

test('a prediction question does not advance until answered; pause holds the lesson', async ({ page }) => {
  await enterLesson(page);
  await jump(page, 'S8');
  await expect(page.getByTestId('lesson-choice-same')).toBeEnabled();
  await page.waitForTimeout(2000);
  await expect(page.getByTestId('lesson')).toHaveAttribute('data-step', 'S8');
  await page.getByTestId('lesson-pause').click();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('lesson-choice-same')).toBeEnabled();
  await page.getByTestId('lesson-choice-different').click();
  await expect(page.getByTestId('speech-bubble').last()).toContainText(line('ls-s8no'));
  await expect(page.getByTestId('lesson-choice-same')).toBeEnabled();
  await page.getByTestId('lesson-choice-same').click();
  await expect(page.getByTestId('lesson-next')).toBeVisible();
});

test('sorting works by tap-then-tray and by keyboard', async ({ page }) => {
  await enterLesson(page);
  await jump(page, 'S12');
  const pair = page.getByTestId('lesson-sort-pair-2-9-5-9');
  await expect(pair).toBeEnabled();
  await pair.click();
  await page.getByTestId('lesson-tray-like').click();
  await expect(page.getByTestId('lesson-sorted-pair-2-9-5-9')).toBeVisible();
  const other = page.getByTestId('lesson-sort-pair-4-7-4-9');
  await expect(other).toBeEnabled();
  await other.focus();
  await page.keyboard.press('u');
  await expect(page.getByTestId('lesson-sorted-pair-4-7-4-9')).toBeVisible();
});

test('skip lesson hands off to the practice exactly once; mute and replay are real buttons', async ({ page }) => {
  await enterLesson(page, '/?dev=1');
  const mute = page.getByTestId('lesson-mute');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('skip-lesson').click();
  await expect(page.getByTestId('tutorial')).toBeVisible();
  await expect(page.getByTestId('lesson')).toHaveCount(0);
});

test.describe('phone held upright', () => {
  test.skip(({ isMobile }) => !isMobile, 'portrait phones only');
  test('shows the rotate notice with a way on to the game', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('start').click();
    await page.getByTestId('skip-intro').click();
    await expect(page.getByTestId('lesson-rotate')).toBeVisible();
    await page.getByTestId('skip-lesson').click();
    await expect(page.getByTestId('tutorial')).toBeVisible();
  });
});
