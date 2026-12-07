/**
 * Judging the learner's answers. Pure and exact: values are compared by cross-multiplication and
 * the requested form is checked separately from the value (2/8 is asked for in eighths, so 1/4 is
 * acknowledged as the same amount but not accepted; a lowest-terms answer needs gcd = 1).
 * Incomplete or impossible input gets neutral guidance and never counts as a miss.
 */
import { frac, isLowest, sameForm, sameValue } from './fraction';
import type { EntryQuestion, Matcher, Rule } from './types';

/** Neutral guidance lines (content/lesson.ts). */
export const NEUTRAL = {
  incomplete: 'ls-inc',
  zero: 'ls-zero',
  equivalent: 'ls-eqv',
  /** The right amount, not yet in lowest terms (a simplify question). */
  reducible: 'ls-s50more',
} as const;

export interface Verdict {
  /** The answer is right: move on. */
  readonly ok: boolean;
  /** Counts as an attempt (false for incomplete / impossible input). */
  readonly counted: boolean;
  /** Willa's line: a hint, or the neutral guidance. Null when right. */
  readonly line: string | null;
}

const RIGHT: Verdict = { ok: true, counted: true, line: null };

function matches(when: Matcher, n: number, d: number, q: EntryQuestion): boolean {
  const [en, ed] = q.expect;
  const given = frac(n, d);
  const want = frac(en, ed);
  if (when === 'else') return true;
  if (when === 'numWrong') return d === ed && n !== en;
  if (when === 'denWrong') return n === en && d !== ed;
  if (when === 'bothWrong') return n !== en && d !== ed;
  if (when === 'equivalent') return sameValue(given, want) && !sameForm(given, want);
  if (when === 'reducible') return sameValue(given, want) && !isLowest(given);
  if ('is' in when) return n === when.is[0] && d === when.is[1];
  if ('n' in when) return n === when.n;
  return false;
}

/** The first rule that fits, else the question's last rule (its general hint). */
function hintFor(rules: readonly Rule[], test: (m: Matcher) => boolean): string | null {
  const rule = rules.find((r) => test(r.when)) ?? rules[rules.length - 1];
  return rule?.line ?? null;
}

/** Judge a typed fraction. `n` / `d` are the box contents (fixed boxes hold the given number). */
export function judgeEntry(q: EntryQuestion, nText: string, dText: string): Verdict {
  const [en, ed] = q.expect;
  const n = q.fields.includes('n') ? (/^\d{1,3}$/.test(nText) ? Number(nText) : null) : en;
  const d = q.fields.includes('d') ? (/^\d{1,3}$/.test(dText) ? Number(dText) : null) : ed;
  if (n === null || d === null) return { ok: false, counted: false, line: NEUTRAL.incomplete };
  if (d === 0) return { ok: false, counted: false, line: NEUTRAL.zero };
  const given = frac(n, d);
  const want = frac(en, ed);
  const right = q.form === 'exact' ? sameForm(given, want) : sameValue(given, want) && isLowest(given);
  if (right) return RIGHT;
  // Specific rules (a named wrong answer, a same-amount answer) come before the general ones.
  const isSpecific = (r: Rule) => typeof r.when === 'object' || r.when === 'equivalent' || r.when === 'reducible';
  const named = q.rules.filter(isSpecific).find((r) => matches(r.when, n, d, q));
  if (named) return { ok: false, counted: true, line: named.line };
  // The same amount written another way, with no rule of its own: acknowledge it, ask for the form
  // (in a simplify question: simplify further, not "use the parts shown").
  if (sameValue(given, want)) return { ok: false, counted: true, line: q.form === 'lowest' && !isLowest(given) ? NEUTRAL.reducible : NEUTRAL.equivalent };
  const general = q.rules.filter((r) => !isSpecific(r));
  return { ok: false, counted: true, line: hintFor(general.length ? general : q.rules, (m) => matches(m, n, d, q)) };
}

/** Judge a picked level (number of parts). */
export function judgePick(expect: number, picked: number | null, rules: readonly Rule[]): Verdict {
  if (picked === null) return { ok: false, counted: false, line: 'ls-pickfirst' };
  if (picked === expect) return RIGHT;
  return { ok: false, counted: true, line: hintFor(rules, (m) => m === 'else' || (typeof m === 'object' && 'pick' in m && m.pick === picked)) };
}

/** Judge a tapped choice (button, rune or card). `correct` null = any choice is welcome. */
export function judgeChoice(correct: readonly string[] | null, id: string, rules: readonly Rule[]): Verdict {
  if (correct === null || correct.includes(id)) return RIGHT;
  return { ok: false, counted: true, line: hintFor(rules, (m) => m === 'else' || (typeof m === 'object' && 'choice' in m && m.choice === id)) };
}

/** Like fractions share a denominator. */
export const isLikePair = (a: readonly [number, number], b: readonly [number, number]) => a[1] === b[1];
