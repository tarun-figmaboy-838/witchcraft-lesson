/**
 * The magic pour: an arc of potion from one vessel's mouth to another's, with droplets running
 * along it, for as long as the runner's pour lasts. Measured from the vessels on screen, drawn in
 * the world's own pixels; it fades in and out (opacity) and the droplets move along the path
 * (offset-distance), so nothing re-lays-out per frame. Presentation only.
 */
import { useLayoutEffect, useState } from 'react';
import type { CSSProperties } from 'react';

export interface StreamSpec {
  readonly seq: number;
  readonly from: string;
  readonly to: string;
  readonly color: string;
  readonly ms: number;
}

function mouth(world: HTMLElement, id: string): { x: number; y: number } | null {
  const el = world.querySelector(`[data-id="${id}"]`);
  const glass = el?.querySelector('.lv__glass-box, .pbottle') ?? el;
  if (!glass) return null;
  const w = world.getBoundingClientRect();
  const r = glass.getBoundingClientRect();
  const zoom = world.offsetWidth > 0 ? w.width / world.offsetWidth : 1;
  // The vessel's open top sits ~10 % below its sprite's top edge.
  return { x: (r.left + r.width / 2 - w.left) / zoom, y: (r.top + r.height * 0.1 - w.top) / zoom };
}

export function MagicStream({ spec, worldRef }: { readonly spec: StreamSpec | null; readonly worldRef: React.RefObject<HTMLDivElement | null> }) {
  const [path, setPath] = useState<{ d: string; seq: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const world = worldRef.current;
    if (!spec || !world) {
      setPath(null);
      return undefined;
    }
    const a = mouth(world, spec.from);
    const b = mouth(world, spec.to);
    if (!a || !b) return undefined;
    const lift = Math.max(40, Math.abs(b.x - a.x) * 0.35);
    const top = Math.min(a.y, b.y) - lift;
    const d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${((a.x + b.x) / 2).toFixed(1)} ${top.toFixed(1)} ${b.x.toFixed(1)} ${(b.y + 6).toFixed(1)}`;
    setPath({ d, seq: spec.seq, w: world.offsetWidth, h: world.offsetHeight });
    const id = window.setTimeout(() => setPath(null), spec.ms + 250);
    return () => window.clearTimeout(id);
  }, [spec, worldRef]);
  if (!path || !spec) return null;
  const style = { ['--stream' as string]: spec.color, ['--stream-ms' as string]: `${spec.ms}ms` } as CSSProperties;
  return (
    <div key={path.seq} className="lstream" style={style} aria-hidden="true">
      <svg className="lstream__svg" width={path.w} height={path.h} viewBox={`0 0 ${path.w} ${path.h}`}>
        <path className="lstream__glow" d={path.d} />
        <path className="lstream__core" d={path.d} />
      </svg>
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} className={`lstream__drop${i % 2 ? ' is-small' : ''}`} style={{ offsetPath: `path('${path.d}')`, animationDelay: `${i * 110}ms` } as CSSProperties} />
      ))}
    </div>
  );
}
