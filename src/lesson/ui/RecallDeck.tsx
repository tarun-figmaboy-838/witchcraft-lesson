/**
 * S52: the seven knowledge cards. One card at a time on the café's own card face (gold trim,
 * parchment); Collect sends it flying into its slot on the collection shelf along the counter, where
 * every collected card stays in view (1 … 7), so the learner watches the set fill up. No character
 * on this screen: only the concepts.
 *
 * This component only draws a RecallView; LessonScene's recall sequence moves it through the
 * phases (materialise → title → visual → explain → ready → collect), each waiting for its
 * animation, the voice line and the learner's Collect, so phases never overlap. The flight is a
 * Web Animation of transform and opacity, measured from the card to its slot.
 */
import { useLayoutEffect, useRef } from 'react';
import { Icon } from '../../components/Icon';
import { LESSON_LABELS } from '../../content/lesson';
import type { RecallCard, VesselW } from '../types';
import { Board } from './Board';
import { Vessel } from './Vessel';

export type RecallPhase = 'materialise' | 'title' | 'visual' | 'explain' | 'ready' | 'collect' | 'done';

export interface RecallView {
  readonly index: number;
  readonly phase: RecallPhase;
  readonly collected: number;
  readonly hl: readonly string[];
  readonly vessels: Readonly<Record<string, Partial<VesselW>>>;
  /** All seven collected: the shelf glows. */
  readonly closed: boolean;
}

/** How long the flight into the shelf takes (the scene waits this long in the collect phase). */
export const RECALL_FLY_MS = 820;

const ORDER: readonly RecallPhase[] = ['materialise', 'title', 'visual', 'explain', 'ready', 'collect', 'done'];
const atLeast = (phase: RecallPhase, min: RecallPhase) => ORDER.indexOf(phase) >= ORDER.indexOf(min);

interface Props {
  readonly cards: readonly RecallCard[];
  readonly view: RecallView;
  readonly onCollect: () => void;
  readonly total: number;
  readonly reduced: boolean;
}

export function RecallDeck({ cards, view, onCollect, total, reduced }: Props) {
  const card = view.phase === 'done' ? null : cards[view.index];
  const showTitle = atLeast(view.phase, 'title');
  const showVisual = atLeast(view.phase, 'visual');
  const cardRef = useRef<HTMLElement>(null);
  const slotRefs = useRef<(HTMLLIElement | null)[]>([]);

  // Collect: the card shrinks into its own slot on the shelf, then the slot shows it.
  useLayoutEffect(() => {
    if (view.phase !== 'collect') return undefined;
    const el = cardRef.current;
    const slot = slotRefs.current[view.index];
    if (!el || !slot) return undefined;
    const a = el.getBoundingClientRect();
    const b = slot.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const s = Math.min(b.width / a.width, b.height / a.height);
    const anim = el.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translateY(-1.5%) scale(1.03)', opacity: 1, offset: 0.18 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.9, offset: 0.88 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0 },
      ],
      { duration: reduced ? 1 : RECALL_FLY_MS, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' },
    );
    return () => anim.cancel();
  }, [view.phase, view.index, reduced]);

  return (
    <div className={`lrecall${view.closed ? ' is-complete' : ''}`} data-testid="lesson-recall" data-card={card?.id ?? 'none'} data-phase={view.phase}>
      {card && (
        <div key={card.id} className="lrecall__stage">
          <article
            ref={cardRef}
            className={`lrecall__card is-${view.phase}`}
            aria-label={showTitle ? `Knowledge card ${view.index + 1} of ${total}: ${card.title}` : `Knowledge card ${view.index + 1} of ${total}`}
            data-testid={`lesson-recall-card-${card.id}`}
          >
            <h2 className={`lrecall__title${showTitle ? ' is-shown' : ''}`}>{card.title}</h2>
            <div className={`lrecall__visual${showVisual ? ' is-shown' : ''}`}>
              <div className="lrecall__vessels">
                {card.vessels.map((v) => (
                  <Vessel key={v.id} id={`${card.id}-${v.id}`} v={{ ...v, ...(view.vessels[v.id] ?? {}) } as VesselW} levelMs={500} bare />
                ))}
              </div>
              <div className="lrecall__eq">
                <Board eq={{ ...card.equation, hl: view.hl }} entry={null} />
              </div>
            </div>
            <p className={`lrecall__rule${showVisual ? ' is-shown' : ''}`}>{card.rule}</p>
          </article>
          <button type="button" className="btn btn--primary lrecall__collect" disabled={view.phase !== 'ready'} onClick={onCollect} data-testid="lesson-collect">
            <Icon name="check" /> {LESSON_LABELS.collect}
          </button>
        </div>
      )}
      {/* The collection: one slot per card; collected cards stay on the shelf. */}
      <ol className="lrecall__shelf" aria-label={`Collected knowledge cards: ${view.collected} of ${total}`} data-testid="lesson-collection" data-count={view.collected}>
        {cards.map((c, i) => {
          const got = i < view.collected;
          const next = !got && card !== null && i === view.index;
          return (
            <li
              key={c.id}
              ref={(el) => {
                slotRefs.current[i] = el;
              }}
              className={`lrecall__slot${got ? ' is-collected' : ''}${next ? ' is-next' : ''}`}
              aria-label={got ? `Card ${i + 1}: ${c.title}` : `Card ${i + 1}: not collected yet`}
              data-testid={`lesson-collected-${c.id}`}
              data-collected={got ? 'true' : 'false'}
            >
              <span className="lrecall__slot-num" aria-hidden="true">
                {i + 1}
              </span>
              {got && (
                <span className="lrecall__slot-title" aria-hidden="true">
                  {c.title}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
