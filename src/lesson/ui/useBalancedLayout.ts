/**
 * Balanced layout: the maths (vessels, board, side panel) and the control column are centred on the
 * stage as one group, a set gap apart, instead of each keeping its own fixed column — one jug and a
 * keypad used to leave a third of the screen empty between them, and screens with no control leaned
 * left. Measured from layout boxes (offsetLeft / offsetWidth, which transforms and running
 * animations don't change), written as two CSS variables (--mx for the maths, --cx for the
 * controls) that the CSS turns into an eased `translate`. Presentation only.
 */
import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** An element's box in `root`'s layout pixels, or null if it isn't laid out there. */
function box(el: Element | null, root: HTMLElement): Box | null {
  if (!(el instanceof HTMLElement) || el.offsetWidth === 0) return null;
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return node === root ? { left: x, right: x + el.offsetWidth, top: y, bottom: y + el.offsetHeight } : null;
}

function union(boxes: readonly Box[]): Box | null {
  if (!boxes.length) return null;
  return {
    left: Math.min(...boxes.map((b) => b.left)),
    right: Math.max(...boxes.map((b) => b.right)),
    top: Math.min(...boxes.map((b) => b.top)),
    bottom: Math.max(...boxes.map((b) => b.bottom)),
  };
}

const boxesOf = (root: HTMLElement, selector: string) =>
  [...root.querySelectorAll(selector)].map((el) => box(el, root)).filter((b): b is Box => b !== null);

/** Screens with their own composition: Willa or a customer on stage, the swipe, the knowledge cards. */
const OWN_LAYOUT = ['has-willa', 'has-customer', 'is-swipe', 'is-dim'];
/** What is on screen now: the jugs (with the stepper and target tag beside them), the board, the
 *  side panel. A jug that appears later keeps its place in the row, but doesn't count. */
const CONTENT = [
  '.lmath .lrow > .lw:not(.is-leaving):not([data-hidden])',
  '.lmath .lrow > .lw:not(.is-leaving):not([data-hidden]) .lv__stepper',
  '.lmath .lrow > .lw:not(.is-leaving):not([data-hidden]) .lv__target-tag',
  '.lmath__board:not(.is-leaving) > *',
  '.lmath__side:not(.is-leaving) > *',
].join(', ');

export function balance(root: HTMLElement): { readonly mx: number; readonly cx: number } {
  const lesson = root.closest('.lesson');
  const maths = root.querySelector<HTMLElement>('.lmath');
  if (!lesson || !maths || OWN_LAYOUT.some((c) => lesson.classList.contains(c))) return { mx: 0, cx: 0 };
  const parts = boxesOf(root, CONTENT);
  const content = union(parts);
  if (!content) return { mx: 0, cx: 0 };
  const controls = union(boxesOf(root, '.lcontrols__stack > :not(.lfeedback)'));
  const width = root.offsetWidth;
  const gap = Math.max(32, width * 0.045);
  let minLeft = Math.min(maths.offsetLeft, content.left);
  // The customer's order scroll (top left): the group starts right of it where they share height.
  const order = box(root.querySelector('.lorder-wrap > *'), root);
  if (order && parts.some((p) => p.top < order.bottom && p.bottom > order.top)) minLeft = Math.max(minLeft, order.right + gap / 2);
  const maxRight = width * 0.975;
  const total = content.right - content.left + (controls ? gap + controls.right - controls.left : 0);
  // Already clean (in bounds, the columns a fair gap apart and no more): keep the columns as they
  // are. Otherwise centre the group on the stage — or, short of room, pack it a gap apart.
  const between = controls ? controls.left - content.right : null;
  if (content.left >= minLeft && between !== null && between >= 0 && between <= gap) return { mx: 0, cx: 0 };
  let left = (width - total) / 2;
  left = Math.max(minLeft, Math.min(left, maxRight - total));
  const mx = left - content.left;
  const cx = controls ? left + (content.right - content.left) + gap - controls.left : 0;
  return { mx: Math.round(mx), cx: Math.round(cx) };
}

/** Keeps --mx / --cx on `ref` up to date after every render and when the stage is resized. */
export function useBalancedLayout(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const { mx, cx } = balance(root);
    const set = (name: string, v: number) => {
      const next = `${v}px`;
      if (root.style.getPropertyValue(name) !== next) root.style.setProperty(name, next);
    };
    set('--mx', mx);
    set('--cx', cx);
  });
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const ro = new ResizeObserver(() => {
      const { mx, cx } = balance(root);
      root.style.setProperty('--mx', `${mx}px`);
      root.style.setProperty('--cx', `${cx}px`);
    });
    ro.observe(root);
    return () => ro.disconnect();
  }, [ref]);
}
