/**
 * The pour, worked out live from the scene every frame — Willa's magic lifts the jug (or the potion
 * bottle) and pours it the way a real one pours:
 *
 *  1. It rises off the counter, glides over the other jug and tips, pivoting on its lip, until the
 *     potion reaches the lip: the angle comes from how much potion it holds (a full jug barely tips,
 *     a nearly empty one tips far).
 *  2. Inside, the potion stays level with the floor whatever the tilt, holding exactly its amount;
 *     as it drains the jug tips further, so the potion keeps reaching the lip.
 *  3. The potion leaves the lip and falls under gravity — thick at the lip, thinner as it speeds up —
 *     onto the other jug's surface where it is right now (it lands closer as the level rises), with
 *     a splash; the last of it falls after the flow stops.
 *  4. Then the jug tips back and floats home.
 *
 * Positions come from the jugs on screen and amounts from their data, so it works at any size and
 * for any pour. The whole flight is checked before it starts: if the tipped jug would reach the
 * narration bubble, the pour point drops a little (the lip dips just inside the other rim) and the
 * lift flattens. The pour's clock stands still while the game is paused. Reduced motion: no pour
 * (LessonScene doesn't start one; the levels just change). Transforms are written straight to the DOM each frame (never React state); the
 * stream and splash use the café pour's look (.pourfx__arc, .pourfx__splash). Presentation only —
 * the amounts were already decided by the runner.
 */
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties } from 'react';

export interface PourSpec {
  readonly seq: number;
  readonly from: string;
  readonly to: string;
  readonly color: string;
  /** Parts moved (of the source's denominator). */
  readonly units: number;
  /** Lift and tip, flow, and tip back + home (ms, real time). */
  readonly lift: number;
  readonly flow: number;
  readonly back: number;
}

interface Vec {
  readonly x: number;
  readonly y: number;
}

/** Inside the jug painting (ui/jug-glass, shares of its box): walls, rim and floor lip, as in Vessel.tsx. */
const INSIDE = { left: 0.085, right: 0.935, top: 0.03, bottom: 0.93 } as const;
/** The cup that holds one whole (the part marks): 13 % … 93 % of the painting. */
const CUP = 0.8;
/** The outer lip the potion leaves from, pouring right (the spout, pouring left). */
const LIP_RIGHT: Vec = { x: 0.985, y: 0.022 };
const LIP_LEFT: Vec = { x: 0.01, y: 0.032 };
/** The potion bottle (ui/potion-bottle-*): its mouth (pivot) and round body, shares of the bottle box (420 × 775). */
const BOTTLE_MOUTH: Vec = { x: 0.5, y: 0.297 };
/** The round body's centre in the bottle's painted box (.pbottle__v, 420 × 586): the potion turns about it. */
const BOTTLE_BODY_Y = 384 / 586;
const BOTTLE_TILT = 1.85; // rad (≈ 106°): mouth well below the body, as the café pour

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
/** The level's own easing (cubic-bezier(0.45, 0.05, 0.35, 1) in lesson.css), closely enough. */
const easeLevel = (v: number) => {
  const t = clamp01(v);
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
};

/** Area of the part of the w × h box with p·g ≥ c (the potion below a level surface). */
function areaBelow(g: Vec, c: number, w: number, h: number): number {
  const box: Vec[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const inside = (p: Vec) => p.x * g.x + p.y * g.y >= c;
  const poly: Vec[] = [];
  for (let i = 0; i < box.length; i += 1) {
    const a = box[i]!;
    const b = box[(i + 1) % box.length]!;
    const ia = inside(a);
    const ib = inside(b);
    if (ia) poly.push(a);
    if (ia !== ib) {
      const da = a.x * g.x + a.y * g.y - c;
      const db = b.x * g.x + b.y * g.y - c;
      const t = da / (da - db);
      poly.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  let s = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

/** World "down" inside a jug tipped by `angle` (CSS rotate, clockwise +). */
const downIn = (angle: number): Vec => ({ x: Math.sin(angle), y: Math.cos(angle) });

/** The level surface (p·g = c) that holds `area` in the w × h box. */
function surfaceC(g: Vec, area: number, w: number, h: number): number {
  const dots = [0, g.x * w, g.y * h, g.x * w + g.y * h];
  let lo = Math.min(...dots);
  let hi = Math.max(...dots);
  for (let k = 0; k < 32; k += 1) {
    const mid = (lo + hi) / 2;
    if (areaBelow(g, mid, w, h) > area) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** How far a jug holding `area` must tip (rad, toward `dir`) for its potion to reach the lip. */
function pourAngle(area: number, w: number, h: number, dir: 1 | -1): number {
  const lip: Vec = dir > 0 ? { x: w, y: 0 } : { x: 0, y: 0 };
  let lo = 0;
  let hi = 2.05;
  for (let k = 0; k < 32; k += 1) {
    const mid = (lo + hi) / 2;
    const g = downIn(dir * mid);
    if (areaBelow(g, lip.x * g.x + lip.y * g.y, w, h) > area) lo = mid;
    else hi = mid;
  }
  return dir * ((lo + hi) / 2);
}

/** A point on the quadratic path from `a` to `b`, lifted over `lift` px at the middle. */
function arc(a: Vec, b: Vec, lift: number, t: number): Vec {
  const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

export function JugPour({ spec }: { readonly spec: PourSpec | null }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!spec || !root) return undefined;
    const source = document.querySelector<HTMLElement>(`.lesson [data-id="${CSS.escape(spec.from)}"]`);
    const target = document.querySelector<HTMLElement>(`.lesson [data-id="${CSS.escape(spec.to)}"]`);
    const bottle = source?.classList.contains('lbottle') ? source.querySelector<HTMLElement>('.pbottle') : null;
    const carrier = bottle ?? source?.querySelector<HTMLElement>('.lv__glass-box') ?? null;
    const goal = target?.querySelector<HTMLElement>('.lv__glass-box') ?? null;
    if (!source || !carrier || !goal) return undefined;

    const svg = root.querySelector<SVGSVGElement>('.pourfx__arc')!;
    const paths = svg.querySelectorAll<SVGPathElement>('.pourfx__arc-glow, .pourfx__arc-body');
    const lines = svg.querySelectorAll<SVGPathElement>('.pourfx__arc-core, .pourfx__arc-spark');
    const splash = root.querySelector<HTMLElement>('.pourfx__splash')!;
    svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);

    // Measured once, upright and at rest.
    carrier.style.transform = '';
    const rest = carrier.getBoundingClientRect();
    const zoom = carrier.offsetWidth > 0 ? rest.width / carrier.offsetWidth : 1;
    const W = carrier.offsetWidth;
    const H = carrier.offsetHeight;
    const to = goal.getBoundingClientRect();
    const dir: 1 | -1 = to.left + to.width / 2 >= rest.left + rest.width / 2 ? 1 : -1;
    const lipShare = bottle ? BOTTLE_MOUTH : dir > 0 ? LIP_RIGHT : LIP_LEFT;
    const lip = { x: lipShare.x * W, y: lipShare.y * H }; // local px (the pivot)
    const lip0 = { x: rest.left + lip.x * zoom, y: rest.top + lip.y * zoom }; // on screen
    // Over the other jug's opening, on the near side, just above its rim.
    const over = { x: to.left + to.width * (dir > 0 ? 0.3 : 0.7), y: to.top - to.height * (bottle ? 0.1 : 0.03) };
    carrier.style.transformOrigin = `${lip.x}px ${lip.y}px`;

    // The potion inside a jug (a bottle never runs out).
    const vessel = bottle ? null : source.matches('.lv') ? source : source.querySelector<HTMLElement>('.lv');
    const tipping = vessel ?? bottle;
    if (!tipping) return undefined;
    const den = Number(vessel?.dataset.den ?? 1) || 1;
    const units0 = Number(vessel?.dataset.units ?? 0);
    const wi = (INSIDE.right - INSIDE.left) * W;
    const hi = (INSIDE.bottom - INSIDE.top) * H;
    const area0 = (units0 / den) * CUP * H * wi;
    const area1 = (Math.max(0, units0 - spec.units) / den) * CUP * H * wi;
    const tilt0 = bottle ? dir * BOTTLE_TILT : pourAngle(area0, wi, hi, dir);
    const tilt1 = bottle ? dir * BOTTLE_TILT : pourAngle(Math.max(area1, wi * hi * 0.004), wi, hi, dir);
    const sea = vessel?.querySelector<HTMLElement>('.lv__sea') ?? null;
    const seaSize = 4 * Math.max(wi, hi);
    if (sea) {
      sea.style.width = `${seaSize}px`;
      sea.style.height = `${seaSize}px`;
      sea.style.setProperty('--sea', spec.color);
    }
    const potion = bottle?.querySelector<HTMLElement>('.pbottle__potion') ?? null;
    const vBox = bottle?.querySelector<HTMLElement>('.pbottle__v') ?? null;
    if (potion && vBox) potion.style.transformOrigin = `50% ${(BOTTLE_BODY_Y - 0.488) * vBox.offsetHeight}px`;
    tipping.dataset.tipping = 'true';
    source.style.zIndex = '30';

    const FALL = Math.max(60, Math.min(320, spec.flow * 0.3));
    const flowOn = Math.max(spec.lift * 0.55, spec.lift - FALL);
    const flowOff = spec.lift + spec.flow - FALL;
    const backOn = flowOff + FALL * 0.6;
    const end = spec.lift + spec.flow + spec.back;
    let rise = Math.max(24, to.height * 0.22);
    const widthAt0 = Math.max(6, to.width * (bottle ? 0.13 : 0.15));
    // The pour's own clock: it stands still while the game is paused (like the lesson clock).
    let last = performance.now();
    let elapsed = 0;
    let raf = 0;

    const liveSurface = () => {
      const s = goal.querySelector('.lv__surface')?.getBoundingClientRect();
      return s ? s.top : to.bottom - to.height * 0.07;
    };

    /** Where the lip is at time t, how far the jug is tipped, and how much potion it still holds. */
    const pose = (t: number): { readonly at: Vec; readonly angle: number; readonly area: number } => {
      if (t < flowOn) {
        const u = smooth(t / flowOn);
        return { at: arc(lip0, over, rise, u), angle: tilt0 * smooth((t / flowOn - 0.25) / 0.75), area: area0 };
      }
      if (t < backOn) {
        const q = easeLevel((t - flowOn) / Math.max(1, flowOff - flowOn));
        return { at: over, angle: tilt0 + (tilt1 - tilt0) * q, area: area0 + (area1 - area0) * q };
      }
      const u = smooth((t - backOn) / Math.max(1, end - backOn));
      return { at: arc(over, lip0, rise, u), angle: tilt1 * (1 - smooth(u / 0.7)), area: area1 };
    };
    /** The highest on-screen point of the jug where it passes under the bubble (its four corners
     *  turned about the lip), or +∞ when it is beside the bubble. */
    const topEdge = ({ at, angle }: { readonly at: Vec; readonly angle: number }) => {
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const corners = [0, W].flatMap((x) => [0, H].map((y) => ({ x: at.x + ((x - lip.x) * cos - (y - lip.y) * sin) * zoom, y: at.y + ((x - lip.x) * sin + (y - lip.y) * cos) * zoom })));
      const xs = corners.map((c) => c.x);
      if (!bubble || Math.max(...xs) < bubble.left - 6 || Math.min(...xs) > bubble.right + 6) return Infinity;
      return Math.min(...corners.map((c) => c.y));
    };
    const overshoot = () => {
      let worst = Infinity;
      for (let i = 0; i <= 48; i += 1) worst = Math.min(worst, topEdge(pose((end * i) / 48)));
      return ceiling - worst;
    };
    // Kept under the narration: an almost empty jug tips nearly flat and stands tall. First the pour
    // point drops a little (the lip may dip just inside the other rim), then the lift flattens.
    const bubble = document.querySelector('.lesson .lhud__narr .bubble')?.getBoundingClientRect();
    const ceiling = bubble && bubble.height > 0 ? bubble.bottom + 6 : -Infinity;
    const high = overshoot();
    if (high > 0) {
      over.y += Math.min(high, to.height * 0.14);
      const still = overshoot();
      if (still > 0) rise = Math.max(0, rise - 2 * still);
    }

    const draw = () => {
      const now = performance.now();
      if (!document.documentElement.classList.contains('game-paused')) elapsed += now - last;
      last = now;
      const t = elapsed;
      const { at, angle, area } = pose(t);
      carrier.style.transform = `translate(${((at.x - lip0.x) / zoom).toFixed(2)}px, ${((at.y - lip0.y) / zoom).toFixed(2)}px) rotate(${angle.toFixed(4)}rad)`;

      // The potion inside stays level and holds its amount.
      if (sea) {
        const g = downIn(angle);
        const c = surfaceC(g, area, wi, hi);
        const mid = { x: wi / 2, y: hi / 2 };
        const k = c - (mid.x * g.x + mid.y * g.y);
        const s = { x: mid.x + k * g.x, y: mid.y + k * g.y };
        sea.style.transform = `translate(${(s.x - seaSize / 2).toFixed(2)}px, ${s.y.toFixed(2)}px) rotate(${(-angle).toFixed(4)}rad)`;
      }
      if (potion) potion.style.transform = `rotate(${(-angle).toFixed(4)}rad)`;

      // The stream: from the lip down to the other jug's surface, under gravity.
      const head = (t - flowOn) / FALL;
      const tail = (t - flowOff) / FALL;
      const surface = liveSurface();
      let shape = '';
      let core = '';
      if (head > 0 && tail < 1) {
        const top = t < flowOff ? at : over;
        const drop = Math.max(8, surface - top.y);
        const span = { x: dir * to.width * 0.1, y: drop };
        const a = clamp01(tail);
        const b = clamp01(head);
        const N = 22;
        const left: string[] = [];
        const right: string[] = [];
        const mid: string[] = [];
        const wob = 1 + Math.sin(t / 70) * 0.06;
        for (let i = 0; i <= N; i += 1) {
          const s = a + ((b - a) * i) / N; // 0 = lip, 1 = surface (time along the fall)
          // Thrown level from the lip: steady sideways, ever faster down (a parabola).
          const p = { x: top.x + span.x * s, y: top.y + span.y * s * s };
          const d = { x: span.x, y: 2 * span.y * s };
          const len = Math.hypot(d.x, d.y) || 1;
          const n = { x: -d.y / len, y: d.x / len };
          const hw = (widthAt0 * wob * Math.max(0.42, 1 / Math.sqrt(1 + 6 * s))) / 2;
          left.push(`${(p.x + n.x * hw).toFixed(1)},${(p.y + n.y * hw).toFixed(1)}`);
          right.unshift(`${(p.x - n.x * hw).toFixed(1)},${(p.y - n.y * hw).toFixed(1)}`);
          mid.push(`${(p.x + n.x * hw * 0.3).toFixed(1)},${(p.y + n.y * hw * 0.3).toFixed(1)}`);
        }
        shape = `M${left.join(' L')} L${right.join(' L')} Z`;
        core = `M${mid.join(' L')}`;
        const landed = head >= 1;
        splash.style.opacity = landed ? '1' : '0';
        splash.style.left = `${(top.x + span.x).toFixed(1)}px`;
        splash.style.top = `${surface.toFixed(1)}px`;
      } else {
        splash.style.opacity = '0';
      }
      paths.forEach((p) => p.setAttribute('d', shape));
      lines.forEach((p) => p.setAttribute('d', core));
      if (t < end) raf = requestAnimationFrame(draw);
      else finish();
    };

    const finish = () => {
      carrier.style.transform = '';
      carrier.style.transformOrigin = '';
      if (sea) sea.style.transform = '';
      if (potion) {
        potion.style.transform = '';
        potion.style.transformOrigin = '';
      }
      delete tipping.dataset.tipping;
      source.style.zIndex = '';
      paths.forEach((p) => p.setAttribute('d', ''));
      lines.forEach((p) => p.setAttribute('d', ''));
      splash.style.opacity = '0';
    };

    splash.style.width = `${(to.width * 0.55).toFixed(1)}px`;
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      finish();
    };
  }, [spec]);

  return createPortal(
    <div ref={rootRef} className="lpour" aria-hidden="true" style={{ ['--potion' as string]: spec?.color ?? 'transparent' } as CSSProperties}>
      <svg className="pourfx__arc" preserveAspectRatio="none">
        <path className="pourfx__arc-glow" d="" />
        <path className="pourfx__arc-body" d="" />
        <path className="pourfx__arc-core" d="" />
        <path className="pourfx__arc-spark" d="" />
        <path className="pourfx__arc-spark pourfx__arc-spark--b" d="" />
      </svg>
      <div className="pourfx__splash">
        <span className="pourfx__ring" />
        <span className="pourfx__drop pourfx__drop--1" />
        <span className="pourfx__drop pourfx__drop--2" />
        <span className="pourfx__drop pourfx__drop--3" />
      </div>
    </div>,
    document.body,
  );
}
