/**
 * Pure scene changes for the lesson: merging patches, pouring whole parts between vessels and
 * re-dividing a vessel. The runner draws whatever these return, and the unit tests replay every
 * step's beats through them, so a pour can never create, lose, overfill or go below empty.
 */
import type { BottleW, Layer, Scene, ScenePatch, VesselW, Widget } from './types';

export const unitsOf = (v: VesselW): number => v.layers.reduce((s, l) => s + l.u, 0);

export function applyPatch(scene: Scene, patch: ScenePatch): Scene {
  let items = scene.items;
  if (patch.items) {
    const next: Record<string, Widget> = { ...scene.items };
    for (const [id, part] of Object.entries(patch.items)) {
      const before = next[id];
      next[id] = (before ? { ...before, ...part } : part) as Widget;
    }
    items = next;
  }
  const board = patch.board === undefined ? scene.board : patch.board === null ? null : scene.board ? { ...scene.board, ...patch.board } : (patch.board as Scene['board']);
  return {
    ...scene,
    ...patch,
    items,
    board,
    row: patch.row ?? scene.row,
  };
}

/** Join neighbouring layers of the same colour. */
function tidy(layers: readonly Layer[]): Layer[] {
  const out: Layer[] = [];
  for (const l of layers) {
    if (l.u <= 0) continue;
    const top = out[out.length - 1];
    if (top && top.c === l.c) out[out.length - 1] = { u: top.u + l.u, c: l.c };
    else out.push({ ...l });
  }
  return out;
}

/** Take `u` parts off the top of a stack: what stays and what is taken (bottom → top). */
export function takeTop(layers: readonly Layer[], u: number): { rest: Layer[]; taken: Layer[] } {
  const rest = layers.map((l) => ({ ...l }));
  const taken: Layer[] = [];
  let left = u;
  while (left > 0 && rest.length > 0) {
    const top = rest[rest.length - 1]!;
    const n = Math.min(top.u, left);
    taken.unshift({ u: n, c: top.c });
    top.u -= n;
    left -= n;
    if (top.u === 0) rest.pop();
  }
  if (left > 0) throw new Error(`Cannot take ${u} parts: only ${u - left} in the vessel.`);
  return { rest: tidy(rest), taken };
}

export interface MoveResult {
  readonly scene: Scene;
  readonly color: string;
}

/**
 * Pour `u` whole parts from `from` (a vessel, or a bottle that never runs out) into `to` (a vessel,
 * or a bottle used as a sink). Both vessels must share the denominator, so a part is the same
 * amount on both sides. Throws on anything that would create, lose or overfill potion.
 */
export function movePotion(scene: Scene, fromId: string, toId: string, u: number): MoveResult {
  const from = scene.items[fromId];
  const to = scene.items[toId];
  if (!from || !to) throw new Error(`Unknown vessel ${fromId} or ${toId}`);
  if (!Number.isInteger(u) || u <= 0) throw new Error(`A pour moves a positive whole number of parts (${u}).`);
  let taken: Layer[];
  const items: Record<string, Widget> = { ...scene.items };
  if (from.kind === 'bottle') {
    taken = [{ u, c: (from as BottleW).color }];
  } else if (from.kind === 'vessel') {
    const split = takeTop(from.layers, u);
    taken = split.taken;
    items[fromId] = { ...from, layers: split.rest };
  } else {
    throw new Error(`${fromId} cannot be poured from`);
  }
  if (to.kind === 'vessel') {
    if (from.kind === 'vessel' && from.den !== to.den) throw new Error(`${fromId} and ${toId} have different parts.`);
    const after = unitsOf(to) + u;
    if (after > to.den) throw new Error(`${toId} would overflow (${after}/${to.den}).`);
    items[toId] = { ...to, layers: tidy([...to.layers, ...taken]) };
  } else if (to.kind !== 'bottle') {
    throw new Error(`${toId} cannot be poured into`);
  }
  return { scene: { ...scene, items }, color: taken[taken.length - 1]?.c ?? '#ffffff' };
}

/**
 * The same potion in a vessel divided into `den` equal parts: every layer is rescaled exactly
 * (1/4 → 2/8 → 3/12; 8/10 → 4/5). Throws if a layer would not be a whole number of parts.
 */
export function splitVessel(scene: Scene, id: string, den: number): Scene {
  const v = scene.items[id];
  if (!v || v.kind !== 'vessel') throw new Error(`Unknown vessel ${id}`);
  const layers = v.layers.map((l) => {
    const u = (l.u * den) / v.den;
    if (!Number.isInteger(u)) throw new Error(`${id}: ${l.u}/${v.den} is not a whole number of ${den}ths.`);
    return { u, c: l.c };
  });
  return { ...scene, items: { ...scene.items, [id]: { ...v, den, layers } } };
}

/** The liquid level as a share of one whole (for drawing only). */
export const levelOf = (v: VesselW): number => unitsOf(v) / v.den;
