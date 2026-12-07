// Silent: the fixtures mute the speakers (tests never make a sound).
import { expect, test } from './fixtures';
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

const UPRIGHT = 'phone held upright';

// By orientation, not device: a screen held upright gets the rotate notice (its own test, below);
// every landscape screen (laptop, the iPad, a phone on its side) gets the lesson.
test.beforeEach(({ viewport }, testInfo) => {
  const upright = Boolean(viewport && viewport.height > viewport.width);
  const forUpright = testInfo.titlePath.includes(UPRIGHT);
  test.skip(upright !== forUpright, forUpright ? 'screens held upright only' : 'a screen held upright gets the rotate notice instead');
});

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
  if ((await sortCard.isVisible().catch(() => false)) && (await sortCard.getAttribute('aria-disabled')) === 'false') {
    // The top card's label reads "a over b and c over d": like fractions share the bottom number.
    // Swiped with the keyboard on the focused card (→ like, ← unlike).
    const [, , aDen, , bDen] = (await sortCard.getAttribute('aria-label'))!.match(/(\d+) over (\d+) and (\d+) over (\d+)/)!;
    await sortCard.focus();
    await page.keyboard.press(aDen === bDen ? 'ArrowRight' : 'ArrowLeft');
    return true;
  }
  return false;
}

test('the whole lesson: every state in order, answered through the real controls, one handoff', async ({ page }) => {
  // Firefox and WebKit run the 53 states more slowly than Chromium headless.
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await enterLesson(page);
  const seen: string[] = [];
  const deadline = Date.now() + 460_000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('tutorial').isVisible().catch(() => false)) break;
    const id = await page.getByTestId('lesson').getAttribute('data-step').catch(() => null);
    if (id && seen[seen.length - 1] !== id) seen.push(id);
    if (id === 'S52') {
      // The knowledge cards come one at a time.
      expect(await page.locator('[data-testid^="lesson-recall-card-"]').count()).toBeLessThanOrEqual(1);
    }
    const acted = await actOnce(page);
    await page.waitForTimeout(acted ? 160 : 90);
  }
  await expect(page.getByTestId('tutorial')).toBeVisible();
  await expect(page.getByTestId('lesson')).toHaveCount(0);
  expect(seen).toEqual(LESSON_STEPS.map((s) => s.id));
  expect(errors).toEqual([]);
});

test('wrong answers get targeted hints in the narration box, then more help; nothing advances unanswered', async ({ page }) => {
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

/** Drags the top card sideways with the mouse (dx < 0: toward Unlike). */
async function swipe(page: Page, id: string, dx: number) {
  const card = page.getByTestId(`lesson-sort-${id}`);
  await expect(card).toHaveAttribute('aria-disabled', 'false');
  const box = (await card.boundingBox())!;
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + dx / 4, cy, { steps: 4 });
  await page.mouse.move(cx + dx, cy + 10, { steps: 6 });
  await page.mouse.up();
}

test('swipe deck: cards are only swiped (no buttons, a tap does nothing), → / ← on the card; filed pairs stay in their holder; a wrong swipe springs back with a hint', async ({ page }) => {
  await enterLesson(page);
  await jump(page, 'S12');
  await expect(page.getByTestId('lesson-holder-like')).toHaveAccessibleName('Like: 0');
  await expect(page.getByTestId('lesson-holder-unlike')).toHaveAccessibleName('Unlike: 0');
  await expect(page.getByTestId('lesson-tray-like')).toHaveCount(0);
  await expect(page.getByTestId('lesson-tray-unlike')).toHaveCount(0);
  // A ghost of the card shows the move until the learner touches the card.
  const first = page.getByTestId('lesson-sort-pair-3-5-3-8');
  await expect(first).toHaveAttribute('aria-disabled', 'false');
  await expect(page.getByTestId('lesson-swipe-ghost')).toHaveCount(1);
  await expect(page.getByTestId('lesson-sort')).not.toHaveAttribute('data-touched', 'true');
  // A tap files nothing.
  await first.click();
  await page.waitForTimeout(400);
  await expect(page.locator('[data-testid^="lesson-sorted-"]')).toHaveCount(0);
  await expect(page.getByTestId('lesson-sort')).toHaveAttribute('data-touched', 'true');
  // 3/5 & 3/8 is unlike: swipe it left into the Unlike holder.
  await swipe(page, 'pair-3-5-3-8', -240);
  await expect(page.getByTestId('lesson-holder-unlike').getByTestId('lesson-sorted-pair-3-5-3-8')).toBeVisible();
  await expect(page.getByTestId('lesson-holder-unlike')).toHaveAccessibleName('Unlike: 1');
  // 2/9 & 5/9 is like: the right arrow key on the card.
  const second = page.getByTestId('lesson-sort-pair-2-9-5-9');
  await expect(second).toHaveAttribute('aria-disabled', 'false');
  await second.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('lesson-holder-like').getByTestId('lesson-sorted-pair-2-9-5-9')).toBeVisible();
  // 4/7 & 4/9 is unlike: swiping it right is wrong — the hint, and the card comes back to the deck.
  await swipe(page, 'pair-4-7-4-9', 240);
  await expect(page.getByTestId('speech-bubble').last()).toContainText(line('ls-s12no'));
  await expect(page.getByTestId('lesson-sort-pair-4-7-4-9')).toBeVisible();
  await expect(page.getByTestId('lesson-sorted-pair-4-7-4-9')).toHaveCount(0);
  await swipe(page, 'pair-4-7-4-9', -240);
  await expect(page.getByTestId('lesson-sorted-pair-4-7-4-9')).toBeVisible();
  // 1/10 & 9/10 is like.
  await swipe(page, 'pair-1-10-9-10', 240);
  await expect(page.getByTestId('lesson-next')).toBeVisible();
  // The whole collection stays in view, each pair in its own holder.
  await expect(page.getByTestId('lesson-holder-like').getByTestId('lesson-sorted-pair-2-9-5-9')).toBeVisible();
  await expect(page.getByTestId('lesson-holder-like').getByTestId('lesson-sorted-pair-1-10-9-10')).toBeVisible();
  await expect(page.getByTestId('lesson-holder-unlike').getByTestId('lesson-sorted-pair-4-7-4-9')).toBeVisible();
});

test('painted pill buttons stay whole: each end cap meets the middle band at any screen size', async ({ page }) => {
  // The caps are sized from --btn-h and the side padding is the cap width; a button made taller with
  // min-height, or given a wider padding, opens a dark seam between cap and middle and cuts the cap.
  const pillFaults = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.lesson .btn')]
        .filter((b) => b.getClientRects().length > 0)
        .flatMap((b) => {
          const cap = parseFloat(getComputedStyle(b, '::before').width);
          const pad = parseFloat(getComputedStyle(b).paddingLeft);
          const capArt = (b.offsetHeight * 80) / 159; // the painted cap's width at this height
          const faults: string[] = [];
          if (pad > cap + 0.01) faults.push(`seam ${(pad - cap).toFixed(1)}px`);
          if (capArt > cap + 0.5) faults.push(`cap cut ${(capArt - cap).toFixed(1)}px`);
          return faults.length ? [`${b.dataset.testid ?? b.className}: ${faults.join(', ')}`] : [];
        }),
    );
  await enterLesson(page);
  const own = page.viewportSize()!;
  // S22 Yes / No, S23 Mix, S18 Check (picker), S25 Next, S52 Collect, S53 Open Potion Café.
  for (const size of [own, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    for (const [id, testId] of [['S22', 'lesson-choice-yes'], ['S23', 'lesson-action'], ['S18', 'lesson-pick-check'], ['S25', 'lesson-next'], ['S52', 'lesson-collect'], ['S53', 'lesson-open']] as const) {
      await jump(page, id);
      await expect(page.getByTestId(testId)).toBeVisible({ timeout: 20_000 });
      expect(await pillFaults(), `${id} at ${size.width}×${size.height}`).toEqual([]);
    }
  }
});

test('the lesson cannot be skipped from its top bar; mute and replay are real buttons', async ({ page }) => {
  await enterLesson(page, '/?dev=1');
  await expect(page.getByTestId('skip-lesson')).toHaveCount(0);
  const mute = page.getByTestId('lesson-mute');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  expect(await page.getByTestId('lesson-replay').evaluate((el) => el.tagName)).toBe('BUTTON');
});

test.describe(UPRIGHT, () => {
  test('shows the rotate notice with a way on to the game', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('start').click();
    await page.getByTestId('skip-intro').click();
    await expect(page.getByTestId('lesson-rotate')).toBeVisible();
    await page.getByTestId('skip-lesson').click();
    await expect(page.getByTestId('tutorial')).toBeVisible();
  });
});
