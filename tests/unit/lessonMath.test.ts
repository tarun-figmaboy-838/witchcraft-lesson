import { describe, expect, it } from 'vitest';
import { judgeChoice, judgeEntry, judgePick, isLikePair, NEUTRAL } from '../../src/lesson/check';
import { bareWord, findCueWord } from '../../src/lesson/cues';
import { add, commonFactors, factors, frac, gcd, hcf, isLowest, isValid, parseEntry, rewriteIn, sameForm, sameValue, simplify, subtract } from '../../src/lesson/fraction';
import type { EntryQuestion } from '../../src/lesson/types';

describe('exact fraction maths', () => {
  it('compares values by cross-multiplying and forms by numbers', () => {
    expect(sameValue(frac(1, 4), frac(2, 8))).toBe(true);
    expect(sameValue(frac(1, 4), frac(3, 12))).toBe(true);
    expect(sameValue(frac(3, 6), frac(1, 3))).toBe(false);
    expect(sameForm(frac(2, 8), frac(2, 8))).toBe(true);
    expect(sameForm(frac(1, 4), frac(2, 8))).toBe(false);
  });

  it('finds gcd, factors and the highest common factor', () => {
    expect(gcd(8, 10)).toBe(2);
    expect(gcd(6, 12)).toBe(6);
    expect(gcd(4, 5)).toBe(1);
    expect(factors(12)).toEqual([1, 2, 3, 4, 6, 12]);
    expect(commonFactors(8, 10)).toEqual([1, 2]);
    expect(hcf(6, 12)).toBe(6);
  });

  it('simplifies to lowest terms (gcd = 1) without changing the amount', () => {
    expect(simplify(frac(8, 10))).toEqual(frac(4, 5));
    expect(simplify(frac(6, 12))).toEqual(frac(1, 2));
    expect(simplify(frac(9, 12))).toEqual(frac(3, 4));
    expect(isLowest(frac(4, 5))).toBe(true);
    expect(isLowest(frac(6, 8))).toBe(false);
  });

  it('adds and subtracts like fractions only, never below zero', () => {
    expect(add(frac(3, 11), frac(5, 11))).toEqual(frac(8, 11));
    expect(add(frac(5, 9), frac(8, 9))).toEqual(frac(13, 9));
    expect(subtract(frac(10, 11), frac(4, 11))).toEqual(frac(6, 11));
    expect(() => add(frac(1, 2), frac(1, 3))).toThrow();
    expect(() => subtract(frac(1, 5), frac(2, 5))).toThrow();
  });

  it('rewrites in another denominator only when exact', () => {
    expect(rewriteIn(frac(1, 4), 8)).toEqual(frac(2, 8));
    expect(rewriteIn(frac(1, 4), 6)).toBeNull();
  });

  it('rejects invalid fractions and parses keypad text', () => {
    expect(isValid(frac(1, 0))).toBe(false);
    expect(isValid(frac(-1, 4))).toBe(false);
    expect(isValid(frac(1.5, 4))).toBe(false);
    expect(parseEntry('3', '8')).toEqual({ n: 3, d: 8 });
    expect(parseEntry('', 'x')).toEqual({ n: null, d: null });
  });
});

const entry = (q: Partial<EntryQuestion>): EntryQuestion => ({ kind: 'entry', fields: ['n', 'd'], expect: [2, 8], form: 'exact', rules: [], ok: 'ok', ...q });

describe('judging typed answers', () => {
  const eighths = entry({ rules: [{ when: { is: [1, 4] }, line: 'eq' }, { when: 'numWrong', line: 'num' }, { when: 'denWrong', line: 'den' }, { when: 'bothWrong', line: 'both' }] });

  it('accepts the requested form and acknowledges an equivalent value separately', () => {
    expect(judgeEntry(eighths, '2', '8').ok).toBe(true);
    expect(judgeEntry(eighths, '1', '4')).toEqual({ ok: false, counted: true, line: 'eq' });
    // Another equal amount with no rule of its own still gets the neutral "same amount" line.
    expect(judgeEntry(eighths, '4', '16')).toEqual({ ok: false, counted: true, line: NEUTRAL.equivalent });
  });

  it('names which number is wrong', () => {
    expect(judgeEntry(eighths, '3', '8').line).toBe('num');
    expect(judgeEntry(eighths, '2', '9').line).toBe('den');
    expect(judgeEntry(eighths, '5', '9').line).toBe('both');
  });

  it('treats blanks and zero denominators as neutral (not counted as a miss)', () => {
    expect(judgeEntry(eighths, '', '8')).toEqual({ ok: false, counted: false, line: NEUTRAL.incomplete });
    expect(judgeEntry(eighths, '2', '')).toEqual({ ok: false, counted: false, line: NEUTRAL.incomplete });
    expect(judgeEntry(eighths, '2', '0')).toEqual({ ok: false, counted: false, line: NEUTRAL.zero });
  });

  it('uses the fixed number when only one box is asked', () => {
    const q = entry({ fields: ['n'], expect: [8, 11], rules: [{ when: 'else', line: 'no' }] });
    expect(judgeEntry(q, '8', '').ok).toBe(true);
    expect(judgeEntry(q, '7', '').line).toBe('no');
  });

  it('requires gcd = 1 for lowest terms', () => {
    const q = entry({ expect: [3, 4], form: 'lowest', rules: [{ when: { is: [9, 12] }, line: 'same' }, { when: 'reducible', line: 'more' }, { when: 'else', line: 'no' }] });
    expect(judgeEntry(q, '3', '4').ok).toBe(true);
    expect(judgeEntry(q, '9', '12').line).toBe('same');
    expect(judgeEntry(q, '6', '8').line).toBe('more');
    expect(judgeEntry(q, '2', '3').line).toBe('no');
  });

  it('judges picks, choices and like pairs', () => {
    expect(judgePick(5, null, []).counted).toBe(false);
    expect(judgePick(5, 5, []).ok).toBe(true);
    expect(judgePick(3, 4, [{ when: { pick: 4 }, line: 'w4' }, { when: 'else', line: 'no' }]).line).toBe('w4');
    expect(judgeChoice(null, 'yes', []).ok).toBe(true);
    expect(judgeChoice(['c-2-6', 'c-3-9'], 'c-3-6', [{ when: { choice: 'c-3-6' }, line: 'w' }]).line).toBe('w');
    expect(isLikePair([2, 9], [5, 9])).toBe(true);
    expect(isLikePair([4, 7], [4, 9])).toBe(false);
  });
});

describe('word cues', () => {
  it('matches words bare and by occurrence', () => {
    const words = 'That is 8/11. Add 3/11 and 3/11!'.split(' ');
    expect(bareWord('Five-fifths,')).toBe('fivefifths');
    expect(findCueWord(words, '8/11')).toBe(2);
    expect(findCueWord(words, '3/11', 1)).toBe(6);
    expect(findCueWord(words, 'missing')).toBe(-1);
  });
});
