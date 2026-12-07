/**
 * Like / Unlike sort (S12) as a swipe deck: one fraction pair at a time on a painted card (Figma AI),
 * between two painted card holders (name on top) — Unlike (rose) on the left, Like (teal) on the right. The card is
 * only swiped: right when the bottom numbers match, left when they don't (keyboard players use
 * → / L and ← / U on the focused card). No buttons, and a tap does nothing. Until the learner
 * touches the card, a see-through ghost of it glides toward each holder to show the move.
 *
 * A swiped card flies into its holder and becomes a small landscape tile there (painted, Figma AI):
 * each holder keeps its collection, tiles stacked straight down the velvet, every pair readable. A
 * wrong swipe springs back out while Willa gives the hint (the runner judges — this only reports
 * the swipe). Dragging and flying write the card's transform straight to the DOM, never through
 * React state.
 */
import { useEffect, useRef } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { LESSON_LABELS } from '../../content/lesson';
import { SORT_TUBE_COLORS } from '../../content/lessonSteps';
import type { SortCard } from '../types';
import { FracPlate } from './FracPlate';
import { Vessel } from './Vessel';

type Tray = 'like' | 'unlike';

/** The flight from the deck into the holder. */
const FLY_MS = 460;
const RETURN_MS = 420;
const LIKE = LESSON_LABELS.like;
const UNLIKE = LESSON_LABELS.unlike;

interface Drag {
  readonly pid: number;
  readonly x: number;
  readonly y: number;
  dx: number;
  dy: number;
  t: number;
  vx: number;
  moved: boolean;
}

const spokenPair = (c: SortCard) => `${c.a[0]} over ${c.a[1]} and ${c.b[0]} over ${c.b[1]}`;
/** How far a card must travel to count as a swipe. */
const threshold = (width: number) => Math.max(56, width * 0.32);

/** One fraction of a pair: on the card, a small calibrated tube above it shows its parts. */
function Part({ n, d, color, tube }: { readonly n: number; readonly d: number; readonly color: string; readonly tube: string | null }) {
  return (
    <span className="lswipe__part">
      {tube && (
        <span className="lswipe__tube" aria-hidden="true">
          <Vessel id={tube} v={{ kind: 'vessel', den: d, layers: [{ u: n, c: color }] }} levelMs={0} bare />
        </span>
      )}
      <FracPlate label={{ n: String(n), d: String(d) }} />
    </span>
  );
}

/**
 * A pair: two fractions with "&". On a card (`tubes` names them) each shows its tube, so the parts
 * can be compared at a glance — the same lines for like fractions, different ones for unlike; the
 * small tiles in the holders show the fractions only.
 */
function Pair({ card, tubes = null }: { readonly card: SortCard; readonly tubes?: string | null }) {
  return (
    <span className="lswipe__pair">
      <Part n={card.a[0]} d={card.a[1]} color={SORT_TUBE_COLORS[0]} tube={tubes && `${tubes}-a`} />
      <span className="lswipe__and">&amp;</span>
      <Part n={card.b[0]} d={card.b[1]} color={SORT_TUBE_COLORS[1]} tube={tubes && `${tubes}-b`} />
    </span>
  );
}

/**
 * A painted card holder: its name on the parchment ribbon across the top, its collection of filed
 * pairs as tiles down the velvet well. The hidden landing tile marks where the next pair will rest, so the flight can
 * aim at it.
 */
function Holder({ tray, cards }: { readonly tray: Tray; readonly cards: readonly SortCard[] }) {
  const placed = cards.filter((c) => c.placed === tray);
  const name = tray === 'like' ? LIKE : UNLIKE;
  return (
    <div className={`lswipe__holder lswipe__holder--${tray}`} role="group" aria-label={`${name}: ${placed.length}`} data-testid={`lesson-holder-${tray}`}>
      <div className="lswipe__well">
        {placed.map((c) => (
          <span key={c.id} className="lswipe__tile" role="img" aria-label={spokenPair(c)} data-testid={`lesson-sorted-${c.id}`}>
            <Pair card={c} />
          </span>
        ))}
        <span className="lswipe__tile lswipe__tile--land" aria-hidden="true" data-land={tray} />
      </div>
      <span className="lswipe__plate">{name}</span>
    </div>
  );
}

export function SwipeSort({ cards, enabled, reduced, onSort }: { readonly cards: readonly SortCard[]; readonly enabled: boolean; readonly reduced: boolean; readonly onSort: (card: string, tray: Tray) => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);
  /** The card in flight (its id), so the next card can be swiped while it is being filed. */
  const busy = useRef<string | null>(null);
  const keepFocus = useRef(false);
  const timers = useRef<number[]>([]);

  const loose = cards.filter((c) => !c.placed);
  const top = loose[0] ?? null;
  const topId = top?.id ?? null;
  const behind = loose.slice(1, 3);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);
  // Keyboard players stay on the deck: the next card takes focus when one is filed.
  useEffect(() => {
    if (keepFocus.current && topId) cardRef.current?.focus();
  }, [topId]);

  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  /** -1 … 1: how far the card leans toward Unlike / Like (shows the stamp, lights the pile). */
  const lean = (dx: number) => {
    const el = cardRef.current;
    const root = rootRef.current;
    if (!el || !root) return;
    const p = Math.max(-1, Math.min(1, dx / threshold(el.offsetWidth)));
    el.style.setProperty('--lean', p.toFixed(3));
    root.dataset.lean = p > 0.3 ? 'like' : p < -0.3 ? 'unlike' : '';
  };
  const springBack = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transition = reduced ? 'none' : `transform ${RETURN_MS}ms var(--ease-spring), opacity 200ms ease`;
    el.style.transform = '';
    el.style.opacity = '';
    lean(0);
    if (rootRef.current && !busy.current) rootRef.current.dataset.drag = '';
  };

  /** From where the card would sit in the deck (without the drag) to the holder's landing tile. */
  const flight = (el: HTMLElement, tray: Tray) => {
    const land = rootRef.current?.querySelector<HTMLElement>(`[data-land='${tray}']`);
    if (!land) return `translate(${tray === 'like' ? 114 : -114}%, 0) scale(0.3)`;
    const pose = el.style.transform;
    el.style.transform = 'none';
    const a = el.getBoundingClientRect();
    el.style.transform = pose;
    void el.offsetWidth; // the flight starts from the drag pose, not from the measuring pose
    const b = land.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    return `translate(${dx}px, ${dy}px) scale(${Math.min(b.width / a.width, b.height / a.height)})`;
  };

  const commit = (dir: 1 | -1) => {
    const el = cardRef.current;
    if (!enabled || busy.current === topId || !el || !topId) return;
    const id = topId;
    busy.current = id;
    keepFocus.current = rootRef.current?.contains(document.activeElement) ?? false;
    const tray: Tray = dir > 0 ? 'like' : 'unlike';
    const ms = reduced ? 0 : FLY_MS;
    el.style.transition = 'none';
    const to = flight(el, tray);
    // Into its holder: it shrinks onto its place in the collection, where the tile unfolds from it.
    el.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.3, 0.1, 0.2, 1)` : 'none';
    el.style.transform = to;
    lean(dir * 1000);
    later(ms, () => {
      onSort(id, tray);
      // Judged at once: a filed card has left the deck; a wrong one springs back for another go.
      later(60, () => {
        if (busy.current === id) busy.current = null;
        if (cardRef.current?.dataset.id === id) springBack();
        else if (!busy.current && rootRef.current) {
          rootRef.current.dataset.lean = '';
          rootRef.current.dataset.drag = '';
        }
      });
    });
  };

  /** The first touch (or key) ends the ghost hint; it comes back only after a long pause. */
  const touched = () => {
    const root = rootRef.current;
    if (!root) return;
    root.dataset.touched = 'true';
    root.dataset.drag = 'true';
  };

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!enabled || busy.current === topId || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.style.transition = 'none';
    touched();
    drag.current = { pid: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: e.timeStamp, vx: 0, moved: false };
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pid !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.vx = (dx - d.dx) / Math.max(1, e.timeStamp - d.t);
    d.dx = dx;
    d.dy = dy;
    d.t = e.timeStamp;
    d.moved = true;
    e.currentTarget.style.transform = `translate(${dx}px, ${dy * 0.35}px) rotate(${dx / 14}deg)`;
    lean(dx);
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.pid !== e.pointerId || !d.moved) return;
    const far = Math.abs(d.dx) > threshold(e.currentTarget.offsetWidth);
    const flick = Math.abs(d.vx) > 0.6 && Math.abs(d.dx) > 24;
    if (enabled && (far || flick)) commit(d.dx > 0 ? 1 : -1);
    else springBack();
  };
  const onCancel = () => {
    drag.current = null;
    springBack();
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowright' || k === 'l') {
      e.preventDefault();
      touched();
      commit(1);
    } else if (k === 'arrowleft' || k === 'u') {
      e.preventDefault();
      touched();
      commit(-1);
    }
  };

  return (
    <div className="lswipe" ref={rootRef} data-testid="lesson-sort" style={{ '--slots': Math.max(1, Math.ceil(cards.length / 2)) } as CSSProperties}>
      <Holder tray="unlike" cards={cards} />
      <div className="lswipe__deck">
        {behind
          .map((c, i) => (
            <span key={c.id} className={`lswipe__card lswipe__card--behind lswipe__card--b${i + 1}`} aria-hidden="true">
              <Pair card={c} tubes={`sort-behind-${c.id}`} />
            </span>
          ))
          .reverse()}
        {top && (
          <button
            key={top.id}
            ref={cardRef}
            type="button"
            className="lswipe__card lswipe__card--top"
            aria-disabled={!enabled}
            aria-label={`${spokenPair(top)}. ${LESSON_LABELS.swipeHelp}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onCancel}
            onKeyDown={onKey}
            data-id={top.id}
            data-testid={`lesson-sort-${top.id}`}
          >
            <span className="lswipe__stamp lswipe__stamp--like" aria-hidden="true">
              {LIKE}
            </span>
            <span className="lswipe__stamp lswipe__stamp--unlike" aria-hidden="true">
              {UNLIKE}
            </span>
            <Pair card={top} tubes={`sort-${top.id}`} />
          </button>
        )}
        {/* The ghost hint: a see-through copy of the card glides toward Like, then Unlike. */}
        {top && enabled && (
          <span key={`ghost-${top.id}`} className="lswipe__card lswipe__ghost" aria-hidden="true" data-testid="lesson-swipe-ghost">
            <Pair card={top} tubes={`sort-ghost-${top.id}`} />
          </span>
        )}
      </div>
      <Holder tray="like" cards={cards} />
    </div>
  );
}
