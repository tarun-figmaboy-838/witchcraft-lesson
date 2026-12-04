/**
 * S52: Willa's seven knowledge cards. One card at a time on the café's own card face (gold trim,
 * parchment), Willa's original sprite rising BEHIND it — clipped so only her head and hat show
 * above its top edge — and a spellbook in the corner counting the cards collected.
 *
 * This component only draws a RecallView; LessonScene's recall sequence moves it through the
 * phases (materialise → rise → title → visual → explain → ready → lower → collect), each waiting
 * for its animation, the voice line and the learner's Collect, so phases never overlap.
 */
import type { CSSProperties } from 'react';
import { CharacterSprite } from '../../components/CharacterSprite';
import type { Expression } from '../../components/CharacterSprite';
import { Icon } from '../../components/Icon';
import { LESSON_LABELS } from '../../content/lesson';
import type { RecallCard, VesselW } from '../types';
import { Board } from './Board';
import { Vessel } from './Vessel';

export type RecallPhase = 'materialise' | 'rise' | 'title' | 'visual' | 'explain' | 'ready' | 'lower' | 'collect' | 'done';

export interface RecallView {
  readonly index: number;
  readonly phase: RecallPhase;
  readonly collected: number;
  readonly hl: readonly string[];
  readonly vessels: Readonly<Record<string, Partial<VesselW>>>;
  readonly closed: boolean;
}

const ORDER: readonly RecallPhase[] = ['materialise', 'rise', 'title', 'visual', 'explain', 'ready', 'lower', 'collect', 'done'];
const atLeast = (phase: RecallPhase, min: RecallPhase) => ORDER.indexOf(phase) >= ORDER.indexOf(min);

interface Props {
  readonly cards: readonly RecallCard[];
  readonly view: RecallView;
  readonly willaExpression: Expression;
  readonly onCollect: () => void;
  readonly total: number;
}

export function RecallDeck({ cards, view, willaExpression, onCollect, total }: Props) {
  const card = view.phase === 'done' ? null : cards[view.index];
  const willaUp = atLeast(view.phase, 'rise') && !atLeast(view.phase, 'lower');
  const showTitle = atLeast(view.phase, 'title');
  const showVisual = atLeast(view.phase, 'visual');
  return (
    <div className="lrecall" data-testid="lesson-recall" data-card={card?.id ?? 'none'} data-phase={view.phase}>
      {card && (
        <div key={card.id} className="lrecall__stage">
          {/* Behind the card: Willa's own sprite, clipped above the card's middle (never her body). */}
          <div className="lrecall__peek" aria-hidden="true">
            <div className={`lrecall__rise${willaUp ? ' is-up' : ''}`}>
              <CharacterSprite id="willa" metre="40cqh" expression={willaExpression} motion="idle" className="lrecall__willa" label="" />
            </div>
          </div>
          <article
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
      {/* The collection tray: the café's painted plaque with a slot (painted card face) per card. */}
      <div className={`lbook${view.closed ? ' is-closed' : ''}${view.phase === 'collect' ? ' is-catching' : ''}`} data-testid="lesson-spellbook" data-count={view.collected} role="status" aria-label={`Spellbook: ${view.collected} of ${total} cards`}>
        <span className="lbook__slots" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`lbook__slot${i < view.collected ? ' is-in' : ''}`} style={{ ['--i' as string]: i } as CSSProperties} />
          ))}
        </span>
        <span className="lbook__plate">
          <span className="lbook__label">Spellbook</span>
          <span className="lbook__count" key={view.collected}>
            {view.collected}/{total}
          </span>
        </span>
      </div>
    </div>
  );
}
