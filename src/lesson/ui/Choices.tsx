/**
 * Answer controls: word buttons and number runes (choice questions), neutral answer cards that
 * show a small vessel of their value once tapped (S24, S42) and the factor runes (S44–S48); the
 * Like / Unlike swipe deck (S12) is SwipeSort.tsx. They only report what the learner did; the
 * runner judges it.
 */
import type { CSSProperties } from 'react';
import type { ChoiceCard, ChoiceQuestion, FactorPanel } from '../types';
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
