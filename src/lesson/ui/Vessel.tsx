/**
 * A calibrated lesson vessel: the game's own painted glass measuring jug (Figma AI, `ui/jug-glass`),
 * holding exactly one whole split into `den` equal parts. Its walls are straight, so equal heights
 * are equal volumes: part k ends at k / den of the calibrated cup, measured from the front lip of
 * its curved floor, so every part is the same height on screen (the café counts from the floor's
 * centre, which made the first part look taller). The potion is a stack of coloured whole parts
 * behind a window that slides to the level (two counter-moving transforms), so pours rise and fall
 * smoothly and the colours never stretch; the clear glass is drawn in front of it.
 *
 * Division marks are keyed by their exact position (2/8 and 1/4 are the same mark), so splitting a
 * vessel draws only the new marks (one old section at a time, bottom → top) and merging fades only
 * the marks that go — the potion's height never changes. Presentation only.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { layerUrl, useArt } from '../../content/art';
import { FractionText } from '../../components/StackedFraction';
import { gcd } from '../fraction';
import { unitsOf } from '../scene';
import type { Layer, VesselW } from '../types';
import { FracPlate } from './FracPlate';
import type { EntryView } from './FracPlate';

/**
 * Calibration inside the jug (% of the painting's height, measured on ui/jug-glass like the café's
 * PotionJug): the one-whole line at 13 %; the empty line at the curved floor's front lip, where the
 * brass ring starts, at 93 %. Must match `.lv__liquid-box` in lesson.css.
 */
const CUP_TOP = 13;
const CUP_BOTTOM = 93;
const BOWL_LIP = 93;
/** Space under the empty line, as a share of the liquid box (none: parts start at the lip). */
const BOWL = (BOWL_LIP - CUP_BOTTOM) / (BOWL_LIP - CUP_TOP);

/** Height (share of the liquid box, from its bottom) of the line after k parts of den. */
export const lineY = (k: number, den: number) => BOWL + ((1 - BOWL) * k) / den;
/** The potion's height for u parts (the bowl fills with the first drop). */
export const levelY = (u: number, den: number) => (u <= 0 ? 0 : lineY(u, den));

const markKey = (k: number, den: number) => {
  const g = gcd(k, den) || 1;
  return `${k / g}/${den / g}`;
};

interface Mark {
  readonly key: string;
  readonly y: number;
  readonly delay: number;
  readonly state: 'still' | 'enter' | 'leave';
}

/** Draw-in time per old section when a vessel is split (matches runner TIMING.splitSection). */
const SECTION_MS = 340;

/** The marks between parts, with what changed since the vessel's last denominator. */
function useMarks(den: number, divs: VesselW['divs']): Mark[] {
  const [change, setChange] = useState<{ readonly from: number; readonly to: number } | null>(null);
  const last = useRef(den);
  useLayoutEffect(() => {
    if (last.current === den) return undefined;
    const from = last.current;
    last.current = den;
    setChange({ from, to: den });
    const id = window.setTimeout(() => setChange(null), from * SECTION_MS + 1000);
    return () => window.clearTimeout(id);
  }, [den]);
  const from = change && change.to === den ? change.from : den;
  const oldKeys = new Set(Array.from({ length: from }, (_, i) => markKey(i + 1, from)));
  const newKeys = new Set<string>();
  const marks: Mark[] = [];
  for (let k = 1; k <= den; k += 1) {
    const key = markKey(k, den);
    newKeys.add(key);
    const isNew = from !== den && !oldKeys.has(key);
    // New marks draw in one old section at a time, bottom → top.
    const section = Math.floor((k / den) * from - 1e-9);
    if (isNew) marks.push({ key, y: lineY(k, den), delay: section * SECTION_MS, state: 'enter' });
    else if (divs === 'reveal') marks.push({ key, y: lineY(k, den), delay: (k - 1) * 260, state: 'enter' });
    else marks.push({ key, y: lineY(k, den), delay: 0, state: 'still' });
  }
  if (from !== den) {
    for (let k = 1; k < from; k += 1) {
      const key = markKey(k, from);
      if (!newKeys.has(key)) marks.push({ key, y: lineY(k, from), delay: 0, state: 'leave' });
    }
  }
  return marks;
}

/** While the level falls, the old layers stay drawn so the leaving potion keeps its colour. */
function useHeldLayers(layers: readonly Layer[], units: number, den: number, ms: number): { readonly layers: readonly Layer[]; readonly den: number } {
  const [held, setHeld] = useState<{ readonly layers: readonly Layer[]; readonly den: number } | null>(null);
  const last = useRef({ layers, units, den });
  useLayoutEffect(() => {
    const before = last.current;
    last.current = { layers, units, den };
    if (units >= before.units || den !== before.den) return undefined;
    setHeld({ layers: before.layers, den: before.den });
    const id = window.setTimeout(() => setHeld(null), ms + 120);
    return () => window.clearTimeout(id);
  }, [layers, units, den, ms]);
  return held ?? { layers, den };
}

export interface PickView {
  readonly value: number | null;
  readonly enabled: boolean;
  readonly onPick: (k: number) => void;
}

interface Props {
  readonly id: string;
  readonly v: VesselW;
  /** Level transition length (the current pour), ms. */
  readonly levelMs: number;
  readonly entry?: EntryView | null;
  /** Level picking (S18, S30). */
  readonly pick?: PickView | null;
  readonly className?: string;
  /** Hide the label plate (recall cards show the equation instead). */
  readonly bare?: boolean;
}

const y = (v: number) => v.toFixed(4);

export function Vessel({ id, v, levelMs, entry = null, pick = null, className, bare = false }: Props) {
  const art = useArt();
  const glass = layerUrl(art, 'ui/jug-glass');
  const units = unitsOf(v);
  const den = v.den;
  const marks = useMarks(den, v.divs ?? 'shown');
  const drawnFrom = useHeldLayers(v.layers, units, den, levelMs);
  const size = v.size ?? 'md';

  let bottom = 0;
  const drawn = drawnFrom.layers.map((l, i) => {
    const from = bottom;
    bottom += l.u;
    return { key: `${i}-${l.c}`, y0: i === 0 ? 0 : lineY(from, drawnFrom.den), y1: lineY(bottom, drawnFrom.den), c: l.c };
  });
  const cells = Array.from({ length: den }, (_, k) => ({ k, y0: lineY(k, den), y1: lineY(k + 1, den) }));
  // Highlighted parts glow themselves — their part lines light up and the potion in them shines —
  // never a box drawn round them: every part (allParts) or a run of parts (outline).
  const run = v.outline && v.outline[1] > v.outline[0] ? v.outline : null;
  const litLow = run ? lineY(run[0], den) - 1e-6 : v.allParts ? 0 : Infinity;
  const litHigh = run ? lineY(run[1], den) + 1e-6 : v.allParts ? Infinity : -Infinity;
  const litTone = run && v.outlineTone === 'remove' ? ' is-lit--remove' : '';
  const picking = Boolean(v.pick && pick);
  const preview = picking ? (pick?.value ?? null) : null;

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!pick?.enabled || !picking) return;
    const cur = pick.value ?? 0;
    const map: Record<string, number> = { ArrowUp: cur + 1, ArrowRight: cur + 1, ArrowDown: cur - 1, ArrowLeft: cur - 1, Home: 1, End: den, PageUp: cur + 1, PageDown: cur - 1 };
    const next = map[event.key];
    if (next === undefined) return;
    event.preventDefault();
    pick.onPick(Math.max(1, Math.min(den, next)));
  };

  const style = { ['--lv-level' as string]: y(levelY(units, den)), ['--lv-ms' as string]: `${levelMs}ms` } as CSSProperties;

  return (
    <div
      className={`lv lv--${size}${v.hidden ? ' is-hidden' : ''}${v.ghost ? ' is-ghost' : ''}${v.glow ? ' is-glow' : ''}${picking ? ' is-picking' : ''}${className ? ` ${className}` : ''}`}
      style={style}
      data-testid={`lesson-vessel-${id}`}
      data-units={units}
      data-den={den}
      data-id={id}
      aria-hidden={v.hidden ? true : undefined}
    >
      <div
        className="lv__glass-box"
        role={picking ? 'slider' : 'img'}
        tabIndex={picking && pick?.enabled ? 0 : undefined}
        aria-label={picking ? `Choose the level, in equal parts of ${den}` : `${units} of ${den} equal parts filled`}
        aria-valuemin={picking ? 0 : undefined}
        aria-valuemax={picking ? den : undefined}
        aria-valuenow={picking ? (preview ?? 0) : undefined}
        aria-valuetext={picking ? `${preview ?? 0} of ${den} parts` : undefined}
        aria-disabled={picking ? !pick?.enabled : undefined}
        onKeyDown={picking ? onKey : undefined}
        data-testid={picking ? 'lesson-picker' : undefined}
      >
        <div className="lv__liquid-box" aria-hidden="true">
          {/* A still clip (the glass's inside), a window sliding to the level, and the potion
              counter-sliding inside it so it stays put while the window reveals or hides it. */}
          <div className="lv__liquid">
            <div className="lv__window">
              <div className="lv__liquid-inner">
                {drawn.map((l) => (
                  <span key={l.key} className="lv__layer" style={{ ['--y0' as string]: y(l.y0), ['--y1' as string]: y(l.y1), ['--c' as string]: l.c } as CSSProperties} />
                ))}
                <span className={`lv__blend${v.blend ? ' is-on' : ''}`} style={v.blend ? ({ ['--c' as string]: v.blend } as CSSProperties) : undefined} />
                <span className="lv__shade" />
                {/* The game's painted glitter, drifting up through the potion (two layers). */}
                <span className="lv__glitter" />
                <span className="lv__glitter lv__glitter--fine" />
                {run && (
                  <span
                    key={`${run[0]}-${run[1]}`}
                    className="lv__lit"
                    style={{ ['--y0' as string]: y(run[0] === 0 ? 0 : lineY(run[0], den)), ['--y1' as string]: y(lineY(run[1], den)) } as CSSProperties}
                  />
                )}
              </div>
              <span className="lv__surface" />
            </div>
          </div>
          {v.divs !== 'hidden' && (
            <div className="lv__marks">
              {marks.map((m) => (
                <span key={m.key} className={`lv__mark lv__mark--${m.state}${m.y > 0.999 ? ' lv__mark--whole' : ''}${m.state !== 'leave' && m.y >= litLow && m.y <= litHigh ? ` is-lit${litTone}` : ''}`} style={{ ['--y' as string]: y(m.y), animationDelay: `${m.delay}ms` } as CSSProperties} />
              ))}
            </div>
          )}
          {typeof v.startMark === 'number' && <span className="lv__start" style={{ ['--y' as string]: y(lineY(v.startMark, den)) } as CSSProperties} />}
          {preview !== null && preview > 0 && <span className="lv__preview" style={{ ['--y1' as string]: y(lineY(preview, den)) } as CSSProperties} data-testid="lesson-pick-preview" data-value={preview} />}
          {v.count && (
            <div className="lv__counts">
              {cells.map((c) => (
                <span key={`${den}-${c.k}`} className={`lv__count${c.k < units ? ' is-filled' : ''}`} style={{ ['--y' as string]: y((c.y0 + c.y1) / 2) } as CSSProperties}>
                  {c.k + 1}
                </span>
              ))}
            </div>
          )}
          {typeof v.target === 'number' && <span className="lv__target" style={{ ['--y' as string]: y(lineY(v.target, den)) } as CSSProperties} />}
        </div>

        {/* While this jug pours (JugPour), its potion is drawn here instead: level with the floor as
            the jug tips, inside the whole glass up to the rim. */}
        <div className="lv__sea-clip" aria-hidden="true">
          <span className="lv__sea" />
        </div>
        {glass ? <img className="lv__glass" src={glass} alt="" draggable={false} /> : <span className="lv__glass lv__glass--missing" />}
        {v.whole && (
          <span className="lv__whole" aria-hidden="true">
            <span className="lv__whole-tag">1 whole</span>
          </span>
        )}
        {typeof v.target === 'number' && v.targetLabel && (
          <span className="lv__target-tag" style={{ ['--y' as string]: y(lineY(v.target, den)) } as CSSProperties} data-testid="lesson-target">
            <FractionText text={v.targetLabel} />
          </span>
        )}

        {picking && pick && (
          <div className="lv__bands">
            {cells.map((c) => (
              <button
                key={c.k}
                type="button"
                tabIndex={-1}
                className={`lv__band${preview !== null && c.k < preview ? ' is-on' : ''}`}
                disabled={!pick.enabled}
                style={{ ['--y0' as string]: y(c.y0), ['--y1' as string]: y(c.y1) } as CSSProperties}
                onClick={() => pick.onPick(c.k + 1)}
                aria-label={`${c.k + 1} of ${den} parts`}
                data-testid={`lesson-band-${c.k + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {picking && pick && (
        <div className="lv__stepper">
          <button type="button" className="lv__step" disabled={!pick.enabled || (preview ?? 0) >= den} onClick={() => pick.onPick(Math.min(den, (preview ?? 0) + 1))} aria-label="One part higher" data-testid="lesson-pick-up">
            ▲
          </button>
          <button type="button" className="lv__step" disabled={!pick.enabled || (preview ?? 0) <= 1} onClick={() => pick.onPick(Math.max(1, (preview ?? 1) - 1))} aria-label="One part lower" data-testid="lesson-pick-down">
            ▼
          </button>
        </div>
      )}

      {!bare && (v.tag || v.label) && (
        <div className="lv__foot">
          {v.tag && <span className="lv__tag">{v.tag}</span>}
          {v.label && <FracPlate label={v.label} entry={entry} testId={`lesson-label-${id}`} glow={Boolean(v.glow)} />}
        </div>
      )}
    </div>
  );
}
