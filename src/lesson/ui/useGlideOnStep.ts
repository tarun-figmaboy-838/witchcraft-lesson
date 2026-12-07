/**
 * A jug (or any row widget) that stays from one state to the next glides and scales into its new
 * place instead of jumping there: the row re-centres when its neighbours leave, a board above makes
 * the jugs shorter, or the state asks for a smaller jug of the same potion (S19 → S20).
 *
 * FLIP, transform only: `capture()` records where each widget is while the old state is still on
 * screen; after the next state commits, each widget that is still there (same `data-glide` key) is
 * moved back to where it was with a transform, which then eases to none. Widgets that are new fade
 * in as before. Off under reduced motion.
 */
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

const GLIDE_MS = 520;

function rectsOf(root: HTMLElement): Map<string, DOMRect> {
  const rects = new Map<string, DOMRect>();
  for (const el of root.querySelectorAll<HTMLElement>('.lw[data-glide]')) {
    if (el.dataset.glide) rects.set(el.dataset.glide, el.getBoundingClientRect());
  }
  return rects;
}

export function useGlideOnStep(root: RefObject<HTMLElement | null>, commit: unknown, enabled: boolean): () => void {
  const from = useRef<Map<string, DOMRect> | null>(null);

  const capture = useCallback(() => {
    from.current = enabled && root.current ? rectsOf(root.current) : null;
  }, [root, enabled]);

  useLayoutEffect(() => {
    const before = from.current;
    const host = root.current;
    if (!before || !host) return;
    from.current = null;
    for (const el of host.querySelectorAll<HTMLElement>('.lw[data-glide]')) {
      const was = before.get(el.dataset.glide ?? '');
      if (!was) continue;
      const now = el.getBoundingClientRect();
      if (!now.width || !now.height || !was.width || !was.height) continue;
      // Anchored at the base, as the jug stands on the counter.
      const scale = was.height / now.height;
      const dx = was.left + was.width / 2 - (now.left + now.width / 2);
      const dy = was.bottom - now.bottom;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(scale - 1) < 0.01) continue;
      el.style.transition = 'none';
      el.style.transformOrigin = '50% 100%';
      el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(4)})`;
      void el.offsetWidth;
      el.style.transition = `transform ${GLIDE_MS}ms var(--ease-out)`;
      el.style.transform = '';
      const done = (e: TransitionEvent) => {
        if (e.target !== el || e.propertyName !== 'transform') return;
        el.style.transition = '';
        el.style.transformOrigin = '';
        el.removeEventListener('transitionend', done);
      };
      el.addEventListener('transitionend', done);
    }
  }, [commit, root]);

  return capture;
}
