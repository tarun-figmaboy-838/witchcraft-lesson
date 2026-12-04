/**
 * The lesson's smaller counter pieces: the potion bottle a pour starts from, the + − → = signs,
 * the big stand-alone fraction (S6), the failed brew's knotted scoop (S3), the concept plaque and
 * the order ticket. All reuse the café's painted kit. Presentation only.
 */
import type { CSSProperties } from 'react';
import { layerUrl, useArt } from '../../content/art';
import { PotionBottle } from '../../components/PotionBottle';
import type { BottleW, FracW, OpW, OrderTicket, PropW } from '../types';
import { FracPlate } from './FracPlate';

export function BottleWidget({ id, w }: { readonly id: string; readonly w: BottleW }) {
  return (
    <div className={`lbottle${w.hidden ? ' is-hidden' : ''}`} data-id={id} data-testid={`lesson-bottle-${id}`} role="img" aria-label="A bottle of potion">
      <PotionBottle color={w.color} className="lbottle__art" />
    </div>
  );
}

const OP_WORD: Record<string, string> = { '+': 'plus', '−': 'minus', '→': 'goes into', '=': 'equals' };

export function OpWidget({ w }: { readonly w: OpW }) {
  return (
    <span className={`lop${w.hidden ? ' is-hidden' : ''}${w.v === '→' ? ' lop--arrow' : ''}`} role="img" aria-label={OP_WORD[w.v] ?? w.v}>
      {w.v}
    </span>
  );
}

export function BigFracWidget({ id, w }: { readonly id: string; readonly w: FracW }) {
  return (
    <div className={`lbig${w.hidden ? ' is-hidden' : ''}`} data-testid={`lesson-frac-${id}`}>
      <FracPlate label={w.label} big notes={w.notes} />
    </div>
  );
}

export function ScoopWidget({ w }: { readonly w: PropW }) {
  const art = useArt();
  const scoop = layerUrl(art, 'props/scoop-popped');
  const puff = layerUrl(art, 'props/sneeze-puff');
  return (
    <div className={`lscoop${w.aside ? ' is-aside' : ''}${w.hidden ? ' is-hidden' : ''}`} role="img" aria-label="The magic scoop, tied in a knot after a failed brew">
      {puff && <img className="lscoop__puff" src={puff} alt="" draggable={false} />}
      {scoop && <img className="lscoop__art" src={scoop} alt="" draggable={false} />}
    </div>
  );
}

export function TitlePlaque({ text }: { readonly text: string }) {
  return (
    <div className="lplaque" role="status" data-testid="lesson-title">
      <span>{text}</span>
    </div>
  );
}

export function OrderTag({ order }: { readonly order: OrderTicket }) {
  return (
    <div className="lorder" data-testid="lesson-order" role="note" aria-label={`${order.name}'s order: ${order.n} over ${order.d}`}>
      <span className="lorder__who">{order.name}’s order</span>
      <FracPlate label={{ n: String(order.n), d: String(order.d) }} />
    </div>
  );
}

/** A soft gold line across vessels at the same level, or under linked denominators. */
export function LinkLine({ rect }: { readonly rect: { readonly left: number; readonly width: number; readonly top: number } | null }) {
  if (!rect) return null;
  return <span className="llink" style={{ left: `${rect.left}px`, width: `${rect.width}px`, top: `${rect.top}px` } as CSSProperties} aria-hidden="true" />;
}
