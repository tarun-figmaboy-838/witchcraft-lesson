/**
 * The lesson's content, checked as data: every storyboard state in order, every line voiced and
 * every cue word present, every pour conserving potion, every question's expected answer matching
 * what its scene shows, and the shared examples coming back exactly as they were.
 */
import { describe, expect, it } from 'vitest';
import { LESSON_LINES } from '../../src/content/lesson';
import { LESSON_STEPS, POTION, RECALL_CARDS, lessonLineIds } from '../../src/content/lessonSteps';
import { VOICE_LINES } from '../../src/content/voice';
import { NEUTRAL } from '../../src/lesson/check';
import { findCueWord, lineWords } from '../../src/lesson/cues';
import { add, frac, hcf, isLowest, sameValue, simplify, subtract } from '../../src/lesson/fraction';
import type { Frac } from '../../src/lesson/fraction';
import { simulateBeats } from '../../src/lesson/runner';
import { unitsOf } from '../../src/lesson/scene';
import type { Beat, Equation, Question, Scene, VesselW } from '../../src/lesson/types';

const vessels = (scene: Scene) => Object.entries(scene.items).filter((e): e is [string, VesselW] => e[1].kind === 'vessel');
const vessel = (scene: Scene, id: string) => {
  const w = scene.items[id];
  if (!w || w.kind !== 'vessel') throw new Error(`no vessel ${id}`);
  return w;
};
/** The scene just before each question, with the question. */
function questions(step: (typeof LESSON_STEPS)[number]): { scene: Scene; q: Question }[] {
  const out: { scene: Scene; q: Question }[] = [];
  step.beats.forEach((beat, i) => {
    if (beat.b === 'ask') out.push({ scene: simulateBeats(step.scene, step.beats.slice(0, i)), q: beat.q });
  });
  return out;
}

/** Solve the board's one unknown ('#n' / '#d'): like fractions joined by + / − on each side of =. */
function solveBoard(eq: Equation, form: 'exact' | 'lowest'): Frac {
  const sides: { sign: 1 | -1; n: string | null; d: string | null }[][] = [[]];
  let sign: 1 | -1 = 1;
  for (const t of eq.terms) {
    if (t.t === 'o') {
      if (t.v === '=') {
        sides.push([]);
        sign = 1;
      } else sign = t.v === '−' ? -1 : 1;
      continue;
    }
    sides[sides.length - 1]!.push({ sign, n: t.n, d: t.d });
  }
  const known = (s: (typeof sides)[number]) => s.every((t) => /^\d+$/.test(t.n ?? '') && /^\d+$/.test(t.d ?? ''));
  const value = (s: (typeof sides)[number]): Frac =>
    s.slice(1).reduce<Frac>((acc, t) => (t.sign === 1 ? add : subtract)(acc, frac(Number(t.n), Number(t.d))), frac(Number(s[0]!.n), Number(s[0]!.d)));
  const k = sides.findIndex((s) => s.some((t) => t.n === '#n' || t.d === '#d'));
  const side = sides[k]!;
  // The unknown alone: the value of the side before it (in lowest terms when asked).
  if (side.length === 1) {
    expect(known(sides[k - 1]!)).toBe(true);
    const v = value(sides[k - 1]!);
    return form === 'lowest' ? simplify(v) : v;
  }
  // The unknown inside a sum or difference whose result is the next side.
  const i = side.findIndex((t) => t.n === '#n');
  const others = side.filter((_, j) => j !== i);
  expect(known(others) && known(sides[k + 1]!)).toBe(true);
  const result = value(sides[k + 1]!);
  const unknown = side[i]!;
  const d = Number(unknown.d);
  // a + x = c → x = c − a;  a − x = c → x = a − c (like fractions: numerators only).
  const before = value(side.slice(0, i).length ? side.slice(0, i) : [{ sign: 1, n: '0', d: String(d) }]);
  const after = side.slice(i + 1).reduce((sum, t) => sum + t.sign * Number(t.n), 0);
  const x = unknown.sign === 1 ? result.n - before.n - after : before.n + after - result.n;
  return frac(x, d);
}

describe('lesson states', () => {
  it('covers S3–S53 with S24A and S51A, in storyboard order', () => {
    const want: string[] = [];
    for (let i = 3; i <= 53; i += 1) {
      want.push(`S${i}`);
      if (i === 24) want.push('S24A');
      if (i === 51) want.push('S51A');
    }
    expect(LESSON_STEPS.map((s) => s.id)).toEqual(want);
  });

  it('walks the nine chapters in order and ends with the café handoff', () => {
    const chapters = LESSON_STEPS.map((s) => s.chapter);
    expect(chapters[0]).toBe(1);
    expect(chapters[chapters.length - 1]).toBe(9);
    chapters.forEach((c, i) => i > 0 && expect(c - chapters[i - 1]!).toBeGreaterThanOrEqual(0));
    expect(LESSON_STEPS.filter((s) => s.then === 'open').map((s) => s.id)).toEqual(['S53']);
  });

  it('only says lines that exist, are voiced, and every line is used', () => {
    const used = lessonLineIds();
    const voiced = new Map(VOICE_LINES.map((l) => [l.id, l.text]));
    for (const id of used) {
      expect(LESSON_LINES, id).toHaveProperty(id);
      expect(voiced.get(id), id).toBe((LESSON_LINES as Record<string, string>)[id]);
    }
    const neutral = new Set<string>([...Object.values(NEUTRAL), 'ls-pickfirst']);
    for (const id of Object.keys(LESSON_LINES)) expect(used.includes(id) || neutral.has(id), id).toBe(true);
  });

  it('times every highlight on a word that is in its line', () => {
    const check = (line: string, words: readonly { word: string; nth?: number }[]) => {
      const text = (LESSON_LINES as Record<string, string>)[line]!;
      for (const c of words) expect(findCueWord(lineWords(text), c.word, c.nth ?? 0), `${line}: "${c.word}"`).toBeGreaterThanOrEqual(0);
    };
    const visit = (beat: Beat) => {
      if (beat.b === 'say') check(beat.line, beat.cues ?? []);
      if (beat.b === 'ask') {
        check(beat.q.ok, beat.q.okCues ?? []);
        beat.q.okBeats?.forEach(visit);
      }
    };
    LESSON_STEPS.forEach((s) => s.beats.forEach(visit));
    for (const card of RECALL_CARDS) {
      check(card.line, card.cues.filter((c) => (c.line ?? 'line') === 'line'));
      if (card.line2) check(card.line2, card.cues.filter((c) => c.line === 'line2'));
    }
  });

  it('conserves potion in every pour: nothing appears, disappears, overfills or goes negative', () => {
    for (const step of LESSON_STEPS) {
      let before = step.scene;
      simulateBeats(step.scene, step.beats, (scene, beat) => {
        for (const [id, v] of vessels(scene)) {
          expect(unitsOf(v), `${step.id} ${id}`).toBeGreaterThanOrEqual(0);
          expect(unitsOf(v), `${step.id} ${id}`).toBeLessThanOrEqual(v.den);
          expect(v.layers.every((l) => Number.isInteger(l.u) && l.u > 0), `${step.id} ${id} whole parts`).toBe(true);
        }
        if (beat.b === 'move') {
          // Exact amounts in 1/27720ths of a whole (27720 = lcm of 1…12): a pour moves potion,
          // it never makes or loses any (a bottle is the only source).
          const L = 27720;
          const amount = (s: Scene) => vessels(s).reduce((sum, [, v]) => sum + unitsOf(v) * (L / v.den), 0);
          const fromBottle = before.items[beat.from]?.kind === 'bottle';
          const toBottle = before.items[beat.to]?.kind === 'bottle';
          const den = fromBottle ? vessel(scene, beat.to).den : vessel(before, beat.from).den;
          const change = fromBottle ? beat.u * (L / den) : toBottle ? -beat.u * (L / den) : 0;
          expect(amount(scene), `${step.id} move ${beat.from}→${beat.to}`).toBe(amount(before) + change);
        }
        if (beat.b === 'split') {
          const a = vessel(before, beat.id);
          const b = vessel(scene, beat.id);
          expect(sameValue(frac(unitsOf(a), a.den), frac(unitsOf(b), b.den)), `${step.id} split keeps the amount`).toBe(true);
        }
        before = scene;
      });
    }
  });

  it('labels show what the vessels hold (an emptied vessel may keep what it gave)', () => {
    for (const step of LESSON_STEPS) {
      const end = simulateBeats(step.scene, step.beats);
      for (const [when, scene] of [['start', step.scene], ['end', end]] as const) {
        for (const [id, v] of vessels(scene)) {
          const { n, d } = v.label ?? { n: null, d: null };
          if (d !== null && /^\d+$/.test(d)) expect(Number(d), `${step.id} ${when} ${id} denominator`).toBe(v.den);
          if (n !== null && /^\d+$/.test(n) && unitsOf(v) > 0) expect(Number(n), `${step.id} ${when} ${id} numerator`).toBe(unitsOf(v));
        }
      }
    }
  });

  it('expects the answer the scene actually shows', () => {
    for (const step of LESSON_STEPS) {
      for (const { scene, q } of questions(step)) {
        const where = `${step.id} ${q.kind}`;
        if (q.kind === 'entry') {
          const onBoard = scene.board?.terms.some((t) => t.t === 'f' && (t.n === '#n' || t.d === '#d'));
          if (onBoard) {
            const want = solveBoard(scene.board!, q.form);
            expect(q.expect, where).toEqual([want.n, want.d]);
          } else {
            const host = vessels(scene).find(([, v]) => v.label?.n === '#n' || v.label?.d === '#d');
            expect(host, where).toBeDefined();
            expect(q.expect, where).toEqual([unitsOf(host![1]), host![1].den]);
          }
          if (q.form === 'lowest') expect(isLowest(frac(q.expect[0], q.expect[1])), where).toBe(true);
        }
        if (q.kind === 'pick') {
          const after = simulateBeats(scene, [{ b: 'ask', q }]);
          expect(unitsOf(vessel(after, q.vessel)), `${where}: the real pour reaches the picked level`).toBe(q.expect);
        }
        if (q.kind === 'cards') {
          const cards = scene.cards ?? [];
          // The value the cards are about: the one vessel (S42), or the sum of the two (S24).
          const vs = vessels(scene).filter(([, v]) => !v.hidden && unitsOf(v) > 0);
          const target = vs.slice(1).reduce((s, [, v]) => add(s, frac(unitsOf(v), v.den)), frac(unitsOf(vs[0]![1]), vs[0]![1].den));
          for (const c of cards) expect(q.correct.includes(c.id), `${where} ${c.id}`).toBe(sameValue(frac(Number(c.n), Number(c.d)), target));
        }
        if (q.kind === 'choice' && q.correct !== null) {
          const vs = vessels(scene);
          if (step.id === 'S8') expect(q.correct).toBe(vs[0]![1].den === vs[1]![1].den ? 'same' : 'different');
          if (step.id === 'S10') expect(q.correct).toBe(vs[0]![1].den === vs[1]![1].den ? 'yes' : 'no');
          if (step.id === 'S48') expect(Number(q.correct)).toBe(hcf(unitsOf(vs[0]![1]), vs[0]![1].den));
        }
        if (q.kind === 'sort') {
          const pairs = scene.sort ?? [];
          expect(pairs.some((p) => p.a[1] === p.b[1])).toBe(true);
          expect(pairs.some((p) => p.a[1] !== p.b[1])).toBe(true);
        }
      }
    }
  });

  it('brings the shared examples back exactly as they were', () => {
    const at = (id: string) => LESSON_STEPS.find((s) => s.id === id)!;
    const end = (id: string) => simulateBeats(at(id).scene, at(id).beats);
    const layers = (s: Scene, id: string) => vessel(s, id).layers;
    // Purple 3/11 and green 5/11 (S8 → S13).
    for (const id of ['S9', 'S13', 'S14']) {
      expect(layers(at(id).scene, 'p')).toEqual(layers(at('S8').scene, 'p'));
      expect(layers(at(id).scene, 'g')).toEqual(layers(at('S8').scene, 'g'));
    }
    // The 8/11 mixture: S14 makes it, S15–S17 and S19 start from it.
    expect(layers(end('S14'), 'r')).toEqual([{ u: 3, c: POTION.purple }, { u: 5, c: POTION.green }]);
    for (const id of ['S15', 'S16', 'S17', 'S19']) expect(layers(at(id).scene, 'r'), id).toEqual(layers(end('S14'), 'r'));
    // S19 adds 2/11 pink; S20 starts from that and blends it orange; S25 and S32 return to it.
    expect(layers(at('S20').scene, 'r')).toEqual(layers(end('S19'), 'r'));
    expect(vessel(end('S20'), 'r').blend).toBe(POTION.orange);
    expect(layers(at('S25').scene, 'r')).toEqual([{ u: 10, c: POTION.orange }]);
    expect(layers(at('S32').scene, 's')).toEqual([{ u: 10, c: POTION.orange }]);
    // S26 removes 4 parts; S27 starts with exactly what is left and what was removed.
    expect(unitsOf(vessel(end('S26'), 'r'))).toBe(unitsOf(vessel(at('S27').scene, 'r')));
    expect(unitsOf(vessel(end('S26'), 'x'))).toBe(unitsOf(vessel(at('S27').scene, 'x')));
    // Equivalent fractions keep the height: 1/4 → 2/8 (S36) and → 3/12 (S39).
    expect(sameValue(frac(unitsOf(vessel(end('S36'), 'q')), vessel(end('S36'), 'q').den), frac(1, 4))).toBe(true);
    expect(vessel(end('S39'), 'one').den).toBe(12);
    // Simplifying keeps the height: 8/10 → 4/5, 6/12 → 1/2, 6/8 → 3/4.
    expect(vessel(end('S46'), 't').den).toBe(5);
    expect(vessel(end('S49'), 'h').den).toBe(2);
    expect(vessel(end('S51A'), 'r').den).toBe(4);
  });
});

describe('knowledge cards (S52)', () => {
  it('has seven cards in order, each with a rule, a voiced line and true maths', () => {
    expect(RECALL_CARDS.map((c) => c.id)).toEqual(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']);
    for (const card of RECALL_CARDS) {
      expect(card.rule.length).toBeGreaterThan(10);
      for (const v of card.vessels) expect(unitsOf(v)).toBeLessThanOrEqual(v.den);
    }
    const f = (n: number, d: number) => frac(n, d);
    expect(add(add(f(3, 11), f(5, 11)), f(2, 11))).toEqual(f(10, 11)); // C3
    expect(add(f(9, 9), f(4, 9))).toEqual(f(13, 9)); // C4
    expect(subtract(f(10, 11), f(4, 11))).toEqual(f(6, 11)); // C5
    expect(sameValue(f(1, 4), f(2, 8)) && sameValue(f(2, 8), f(3, 12))).toBe(true); // C6
    expect(simplify(f(8, 10))).toEqual(f(4, 5)); // C7
    expect(hcf(8, 10)).toBe(2);
  });
});
