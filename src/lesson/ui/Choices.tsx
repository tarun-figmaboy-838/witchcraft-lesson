/**
 * Answer controls: word buttons and number runes (choice questions), neutral answer cards that
 * show a small vessel of their value once tapped (S24, S42), the Like / Unlike sort (S12, by drag,
 * tap-then-tray, or keyboard) and the factor runes (S44–S48). They only report what the learner
 * did; the runner judges it.
 */
import { useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { LESSON_LABELS } from '../../content/lesson';
import type { ChoiceCard, ChoiceQuestion, FactorPanel, SortCard } from '../types';
import { FracPlate } from './FracPlate';
import { Vessel } from './Vessel';

export function ChoiceButtons({ q, enabled, onChoose }: { readonly q: ChoiceQuestion; readonly enabled: boolean; readonly onChoose: (id: string) => void }) {
  return (
    <div className={`lchoices${q.runes ? ' lchoices--runes' : ''}`} role="group" aria-label="Choose an answer">
      {q.options.map((o) => (
        <button key={o.id} type="button" className={q.runes ? 'lrune' : 'btn btn--secondary lchoice'} disabled={!enabled} onClick={() => onChoose(o.id)} data-testid={`lesson-choice-${o.id}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function AnswerCards({ cards, enabled, onTap, reference }: { readonly cards: readonly ChoiceCard[]; readonly enabled: boolean; readonly onTap: (id: string) => void; readonly reference: number | null }) {
  return (
    <div className="lcards" role="group" aria-label="Answer cards">
      {cards.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`lcard lcard--${c.state ?? 'idle'}`}
          disabled={!enabled || c.state === 'right'}
          onClick={() => onTap(c.id)}
          aria-label={`${c.n} over ${c.d ?? ''}${c.state === 'right' ? ', correct' : c.state === 'wrong' ? ', not this one' : ''}`}
          data-testid={`lesson-card-${c.id}`}
          data-state={c.state ?? 'idle'}
        >
          <FracPlate label={{ n: c.n, d: c.d ?? null }} />
          {c.mini && (
            <span className="lcard__minis">
              {splitWholes(c.mini.u, c.mini.den).map((u, i) => (
                <span key={i} className="lcard__mini" style={reference !== null ? ({ ['--ref' as string]: reference.toFixed(4) } as CSSProperties) : undefined}>
                  <Vessel id={`${c.id}-mini-${i}`} v={{ kind: 'vessel', den: c.mini!.den, layers: u > 0 ? [{ u, c: c.mini!.c }] : [], size: 'xs', divs: 'shown' }} levelMs={700} bare />
                  {reference !== null && <span className="lcard__ref" />}
                </span>
              ))}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

type Tray = 'like' | 'unlike';

export function SortGame({ cards, enabled, onSort }: { readonly cards: readonly SortCard[]; readonly enabled: boolean; readonly onSort: (card: string, tray: Tray) => void }) {
  const [held, setHeld] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const start = useRef<{ x: number; y: number; id: string; moved: boolean } | null>(null);
  const trays = useRef<Record<Tray, HTMLDivElement | null>>({ like: null, unlike: null });

  const place = (tray: Tray, id = held) => {
    if (!id || !enabled) return;
    setHeld(null);
    onSort(id, tray);
  };
  const trayAt = (x: number, y: number): Tray | null => {
    for (const t of ['like', 'unlike'] as const) {
      const r = trays.current[t]?.getBoundingClientRect();
      if (r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return t;
    }
    return null;
  };
  const onDown = (e: PointerEvent<HTMLButtonElement>, id: string) => {
    if (!enabled) return;
    start.current = { x: e.clientX, y: e.clientY, id, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.moved && Math.hypot(dx, dy) < 8) return;
    s.moved = true;
    setDrag({ id: s.id, dx, dy });
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    const s = start.current;
    start.current = null;
    setDrag(null);
    if (!s) return;
    if (s.moved) {
      const t = trayAt(e.clientX, e.clientY);
      if (t) place(t, s.id);
    } else {
      setHeld((h) => (h === s.id ? null : s.id));
    }
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    const k = e.key.toLowerCase();
    if (k === 'l') {
      e.preventDefault();
      place('like', id);
    } else if (k === 'u') {
      e.preventDefault();
      place('unlike', id);
    } else if (k === 'enter' || k === ' ') {
      e.preventDefault();
      setHeld((h) => (h === id ? null : id));
    }
  };

  const loose = cards.filter((c) => !c.placed);
  const inTray = (t: Tray) => cards.filter((c) => c.placed === t);
  const pair = (c: SortCard) => (
    <>
      <FracPlate label={{ n: String(c.a[0]), d: String(c.a[1]) }} />
      <span className="lsort__and">&amp;</span>
      <FracPlate label={{ n: String(c.b[0]), d: String(c.b[1]) }} />
    </>
  );

  return (
    <div className="lsort" data-testid="lesson-sort">
      <div className="lsort__pile" role="group" aria-label="Fraction pairs to sort. Press L for like, U for unlike.">
        {loose.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`lsort__card${held === c.id ? ' is-held' : ''}${drag?.id === c.id ? ' is-dragging' : ''}`}
            style={drag?.id === c.id ? ({ transform: `translate(${drag.dx}px, ${drag.dy}px) rotate(-3deg)` } as CSSProperties) : undefined}
            disabled={!enabled}
            aria-pressed={held === c.id}
            aria-label={`${c.a[0]} over ${c.a[1]} and ${c.b[0]} over ${c.b[1]}`}
            onPointerDown={(e) => onDown(e, c.id)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => {
              start.current = null;
              setDrag(null);
            }}
            onKeyDown={(e) => onKey(e, c.id)}
            data-testid={`lesson-sort-${c.id}`}
          >
            {pair(c)}
          </button>
        ))}
      </div>
      <div className="lsort__trays">
        {(['like', 'unlike'] as const).map((t) => (
          <div key={t} className={`lsort__tray lsort__tray--${t}${held ? ' is-ready' : ''}`} ref={(el) => void (trays.current[t] = el)}>
            <button type="button" className={`btn ${t === 'like' ? 'btn--primary' : 'btn--secondary'} lsort__tray-btn`} disabled={!enabled || !held} onClick={() => place(t)} data-testid={`lesson-tray-${t}`}>
              {t === 'like' ? `= ${LESSON_LABELS.like}` : `≠ ${LESSON_LABELS.unlike}`}
            </button>
            <div className="lsort__placed">
              {inTray(t).map((c) => (
                <span key={c.id} className="lsort__card lsort__card--placed" data-testid={`lesson-sorted-${c.id}`}>
                  {pair(c)}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FactorRunes({ panel }: { readonly panel: FactorPanel }) {
  return (
    <div className="lfactors" data-testid="lesson-factors">
      {panel.groups.map((g) => (
        <div key={g.label} className="lfactors__group" role="group" aria-label={`${g.label}: ${g.items.slice(0, g.shown).join(', ')}`}>
          <span className="lfactors__label">{g.label}</span>
          <span className="lfactors__row">
            {g.items.map((n, i) => (
              <span
                key={n}
                className={`lfactors__rune${i < g.shown ? ' is-shown' : ''}${g.hl?.includes(n) ? ' is-hl' : ''}${g.gold === n ? ' is-gold' : ''}`}
                style={{ animationDelay: `${i * 140}ms` } as CSSProperties}
                aria-hidden="true"
              >
                {n}
              </span>
            ))}
          </span>
        </div>
      ))}
      {panel.note && <p className="lfactors__note">{panel.note}</p>}
    </div>
  );
}

/** More than one whole fills a vessel, then starts another (7/5 → 5/5 and 2/5). */
function splitWholes(u: number, den: number): number[] {
  const out: number[] = [];
  let left = Math.max(0, u);
  do {
    out.push(Math.min(den, left));
    left -= den;
  } while (left > 0);
  return out;
}
