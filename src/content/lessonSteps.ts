/**
 * The workshop lesson, state by state (storyboard "Potions & Portions: First Brews", S3–S53 plus
 * the short bridges S24A and S51A). Each state has a complete starting scene — so a dev jump, a
 * replayed intro or a return to an earlier example restores exactly what it showed — and the
 * beats the runner plays (src/lesson/runner.ts). Words live in lesson.ts (by line id).
 *
 * Quantities are fixed by the storyboard. Examples that come back keep their exact state:
 * purple 3/11 and green 5/11 (S8 → S13), the 8/11 mixture (S15 → S19) and the orange 10/11
 * (S20 → S25 → S32). Unit tests replay every state's pours (tests/unit/lessonSteps.test.ts).
 */
import type { Beat, ChoiceCard, Cue, Equation, FactorPanel, FracLabel, Layer, LessonStep, Part, Question, RecallCard, Scene, ScenePatch, Term, VesselSize, VesselW, Widget } from '../lesson/types';
import { LESSON_LABELS } from './lesson';

/** Potion colours, from the café's own palette (orders.ts). */
export const POTION = {
  purple: '#A88BF2',
  green: '#6FE3C2',
  pink: '#FF7EB6',
  sky: '#7FD6FF',
  teal: '#4FD1C5',
  lime: '#B9EE5C',
  apricot: '#F7B267',
  orange: '#F79A4B',
} as const;

/** S12's swipe cards: the first fraction's jug is purple, the second's green. */
export const SORT_TUBE_COLORS = [POTION.purple, POTION.green] as const;

// ---- small builders ---------------------------------------------------------------------------

const L = (n: Part, d: Part, extra: Partial<FracLabel> = {}): FracLabel => ({ n, d, ...extra });
const layer = (u: number, c: string): Layer[] => (u > 0 ? [{ u, c }] : []);

function vessel(den: number, layers: Layer[], extra: Partial<VesselW> = {}): VesselW {
  return { kind: 'vessel', den, layers, divs: 'shown', ...extra };
}
const op = (v: string, hidden = false): Widget => ({ kind: 'op', v, hidden });
const f = (n: Part, d: Part, tone: 'result' | null = null): Term => ({ t: 'f', n, d, tone });
const o = (v: string): Term => ({ t: 'o', v });
const eq = (terms: Term[], shown = terms.length, extra: Partial<Equation> = {}): Equation => ({ terms, shown, ...extra });

function scene(items: Record<string, Widget>, row: string[], extra: Partial<Scene> = {}): Scene {
  return { items, row, board: null, title: null, factors: null, cards: null, sort: null, order: null, customer: null, link: null, dim: false, door: { sign: 'CLOSED', open: false }, queue: [], willa: false, ...extra };
}

const say = (line: string, cues?: Cue[], extra: Partial<Extract<Beat, { b: 'say' }>> = {}): Beat => ({ b: 'say', line, cues, ...extra });
const set = (patch: ScenePatch, ms = 0, sfx?: Extract<Beat, { b: 'set' }>['sfx']): Beat => ({ b: 'set', patch, ms, sfx });
const act = (label: string, icon?: Extract<Beat, { b: 'act' }>['icon']): Beat => ({ b: 'act', label, icon });
const move = (from: string, to: string, u: number): Beat => ({ b: 'move', from, to, u });
const split = (id: string, den: number): Beat => ({ b: 'split', id, den });
const cast: Beat = { b: 'cast' };
const wait = (ms: number): Beat => ({ b: 'wait', ms });
const ask = (q: Question): Beat => ({ b: 'ask', q });
const cue = (word: string, patch: ScenePatch, nth?: number): Cue => ({ word, patch, nth });
/** Patch one vessel. */
const pv = (id: string, change: Partial<VesselW>): ScenePatch => ({ items: { [id]: change } });
const pvs = (changes: Record<string, Partial<VesselW>>): ScenePatch => ({ items: changes });

function factorPanel(groups: [string, number[], number][], hl: number[] = [], gold: number | null = null, note: string | null = null): FactorPanel {
  return { groups: groups.map(([label, items, shown]) => ({ label, items, shown, hl, gold })), note };
}

// ---- shared examples (kept identical wherever they return) ---------------------------------------

const PURPLE_3_11 = (extra: Partial<VesselW> = {}) => vessel(11, layer(3, POTION.purple), { label: L('3', '11'), ...extra });
const GREEN_5_11 = (extra: Partial<VesselW> = {}) => vessel(11, layer(5, POTION.green), { label: L('5', '11'), ...extra });
/** The 8/11 mixture: purple 3 under green 5. */
const MIX_8_11 = (extra: Partial<VesselW> = {}) => vessel(11, [{ u: 3, c: POTION.purple }, { u: 5, c: POTION.green }], { label: L('8', '11'), ...extra });
/** The orange 10/11 mixture (S20 blend), kept for S25–S28 and S32. */
const ORANGE_10_11 = (extra: Partial<VesselW> = {}) => vessel(11, layer(10, POTION.orange), { label: L('10', '11'), ...extra });

const SIZE = (size: VesselSize) => ({ size });

// ---- the states ---------------------------------------------------------------------------------

export const LESSON_STEPS: readonly LessonStep[] = [
  // =============================================================== Chapter 1 — parts of a whole
  {
    id: 'S3',
    chapter: 1,
    title: 'Willa needs help — the failed brew, then the invitation',
    scene: scene({ scoop: { kind: 'prop', name: 'scoop' } }, ['scoop'], { willa: true }),
    beats: [
      { b: 'sfx', name: 'puff' },
      { b: 'willa', expression: 'oops', ms: 700 },
      say('ls-s3', [], { willa: 'idle' }),
      act(LESSON_LABELS.learn, 'play'),
      set({ items: { scoop: { aside: true } } }, 650, 'whoosh'),
    ],
    then: 'auto',
  },
  {
    id: 'S4',
    chapter: 1,
    title: 'Equal parts — one whole, four equal sections',
    scene: scene({ tube: vessel(4, [], { divs: 'hidden', hidden: true, ...SIZE('lg') }) }, ['tube']),
    beats: [
      set(pv('tube', { hidden: false }), 700, 'sparkle'),
      say('ls-s4a', [cue('whole.', pv('tube', { whole: true }))]),
      say('ls-s4b', [cue('four', pv('tube', { whole: false, divs: 'reveal' }))]),
      wait(900),
    ],
  },
  {
    id: 'S5',
    chapter: 1,
    title: 'Fill one part — potion stops exactly at the first of four marks',
    scene: scene({ bottle: { kind: 'bottle', color: POTION.purple }, tube: vessel(4, [], SIZE('lg')) }, ['bottle', 'tube']),
    beats: [say('ls-s5'), act(LESSON_LABELS.fill, 'drop'), cast, move('bottle', 'tube', 1)],
    then: 'auto',
  },
  {
    id: 'S6',
    chapter: 1,
    title: 'Numerator and denominator — 1 then 4, linked to the jug',
    scene: scene({ tube: vessel(4, layer(1, POTION.purple), SIZE('lg')), big: { kind: 'frac', label: L(null, null) } }, ['tube', 'big']),
    beats: [
      say('ls-s6a'),
      say('ls-s6b', [cue('numerator', { items: { big: { label: L('1', null, { hl: 'n' }), notes: { n: 'numerator' } }, tube: { outline: [0, 1] } } })]),
      say('ls-s6c', [cue('denominator', { items: { big: { label: L('1', '4', { hl: 'd' }), notes: { n: 'numerator', d: 'denominator' } }, tube: { outline: null, allParts: true } } })]),
      wait(500),
    ],
  },
  {
    id: 'S7',
    chapter: 1,
    title: 'Fraction recall — type 3/8',
    scene: scene({ tube8: vessel(8, layer(3, POTION.teal), { label: L('#n', '#d'), ...SIZE('lg') }) }, ['tube8']),
    beats: [
      say('ls-s7q'),
      ask({
        kind: 'entry',
        fields: ['n', 'd'],
        expect: [3, 8],
        form: 'exact',
        rules: [
          { when: 'numWrong', line: 'ls-s7n' },
          { when: 'denWrong', line: 'ls-s7d' },
          { when: 'bothWrong', line: 'ls-s7b' },
        ],
        explicit: 'ls-count',
        assist: pv('tube8', { count: true }),
        ok: 'ls-s7ok',
        okPatch: pv('tube8', { label: L('3', '8', { tone: 'good' }), count: false }),
        okCues: [cue('three', pv('tube8', { outline: [0, 3], label: L('3', '8', { hl: 'n', tone: 'good' }) })), cue('eight', pv('tube8', { outline: null, allParts: true, label: L('3', '8', { hl: 'd', tone: 'good' }) }))],
      }),
    ],
  },

  // =============================================================== Chapter 2 — like and unlike
  {
    id: 'S8',
    chapter: 2,
    title: 'Compare — 3/11 and 5/11: same or different denominators?',
    scene: scene({ p: PURPLE_3_11(SIZE('lg')), g: GREEN_5_11(SIZE('lg')) }, ['p', 'g']),
    beats: [
      set(pvs({ p: { label: L('3', '11', { hl: 'd' }) }, g: { label: L('5', '11', { hl: 'd' }) } }), 500),
      say('ls-s8q'),
      ask({
        kind: 'choice',
        options: [
          { id: 'same', label: 'Same' },
          { id: 'different', label: 'Different' },
        ],
        correct: 'same',
        rules: [{ when: 'else', line: 'ls-s8no' }],
        ok: 'ls-s8ok',
      }),
    ],
  },
  {
    id: 'S9',
    chapter: 2,
    title: 'Like fractions — both denominators are 11',
    scene: scene({ p: PURPLE_3_11(SIZE('lg')), g: GREEN_5_11(SIZE('lg')) }, ['p', 'g']),
    beats: [
      say('ls-s9a', [cue('denominators', pv('p', { label: L('3', '11', { hl: 'd' }) })), cue('eleven.', { items: { g: { label: L('5', '11', { hl: 'd' }) } }, link: { kind: 'den', ids: ['p', 'g'] } })]),
      say('ls-s9b', [cue('like', { title: 'Like fractions' })]),
      say('ls-s9c', [cue('same', pvs({ p: { allParts: true }, g: { allParts: true } })), cue('filled', pvs({ p: { allParts: false, outline: [0, 3] }, g: { allParts: false, outline: [0, 5] } }))]),
    ],
  },
  {
    id: 'S10',
    chapter: 2,
    title: 'Different denominators — 2/6 and 2/12: Yes / No',
    scene: scene({ a: vessel(6, layer(2, POTION.teal), { label: L('2', '6'), ...SIZE('lg') }), b: vessel(12, layer(2, POTION.pink), { label: L('2', '12'), ...SIZE('lg') }) }, ['a', 'b']),
    beats: [
      say('ls-s10q'),
      ask({
        kind: 'choice',
        options: [
          { id: 'yes', label: 'Yes' },
          { id: 'no', label: 'No' },
        ],
        correct: 'no',
        rules: [{ when: 'else', line: 'ls-s10no' }],
        ok: 'ls-s10ok',
        okCues: [cue('six', pv('a', { label: L('2', '6', { hl: 'd' }) })), cue('twelve.', pv('b', { label: L('2', '12', { hl: 'd' }) }))],
      }),
    ],
  },
  {
    id: 'S11',
    chapter: 2,
    title: 'Unlike fractions — part sizes compared',
    scene: scene({ a: vessel(6, layer(2, POTION.teal), { label: L('2', '6'), ...SIZE('lg') }), b: vessel(12, layer(2, POTION.pink), { label: L('2', '12'), ...SIZE('lg') }) }, ['a', 'b']),
    beats: [
      say('ls-s11a', [
        cue('different', pv('a', { label: L('2', '6', { hl: 'd' }), outline: [0, 1] })),
        cue('denominators', pv('b', { label: L('2', '12', { hl: 'd' }), outline: [0, 1] })),
        cue('unlike', { title: 'Unlike fractions' }),
      ]),
      say('ls-s11b', [cue('numerator', pvs({ a: { label: L('2', '6', { hl: 'n' }), outline: null }, b: { label: L('2', '12', { hl: 'n' }), outline: null } }))]),
    ],
  },
  {
    id: 'S12',
    chapter: 2,
    title: 'Swipe fraction pairs: right for like, left for unlike',
    scene: scene({}, [], {
      sort: [
        { id: 'pair-3-5-3-8', a: [3, 5], b: [3, 8] },
        { id: 'pair-2-9-5-9', a: [2, 9], b: [5, 9] },
        { id: 'pair-4-7-4-9', a: [4, 7], b: [4, 9] },
        { id: 'pair-1-10-9-10', a: [1, 10], b: [9, 10] },
      ],
    }),
    beats: [say('ls-s12q'), say('ls-s12how', [], { pause: 200 }), ask({ kind: 'sort', rules: [{ when: 'else', line: 'ls-s12no' }], explicit: 'ls-s12x', ok: 'ls-s12ok' })],
  },

  // =============================================================== Chapter 3 — adding like fractions
  {
    id: 'S13',
    chapter: 3,
    title: 'Return to the potions — purple 3/11 + green 5/11 restored',
    scene: scene({ p: PURPLE_3_11(SIZE('lg')), plus: op('+'), g: GREEN_5_11(SIZE('lg')) }, ['p', 'plus', 'g']),
    beats: [say('ls-s13')],
  },
  {
    id: 'S14',
    chapter: 3,
    title: 'Combine — 3 parts, then 5 parts into an empty 11-part jug',
    scene: scene({ p: PURPLE_3_11(SIZE('lg')), plus: op('+'), g: GREEN_5_11(SIZE('lg')), arrow: op('→'), r: vessel(11, [], { label: L(null, '11'), ...SIZE('lg') }) }, ['p', 'plus', 'g', 'arrow', 'r']),
    beats: [say('ls-s14'), act(LESSON_LABELS.mix, 'drop'), cast, move('p', 'r', 3), wait(350), move('g', 'r', 5)],
    then: 'auto',
  },
  {
    id: 'S15',
    chapter: 3,
    title: 'Find the sum before the reveal — ?/11',
    scene: scene({ p: PURPLE_3_11({ layers: [], ghost: true, ...SIZE('lg') }), plus: op('+'), g: GREEN_5_11({ layers: [], ghost: true, ...SIZE('lg') }), arrow: op('→'), r: MIX_8_11({ label: L('#n', '11'), ...SIZE('lg') }) }, ['p', 'plus', 'g', 'arrow', 'r']),
    beats: [
      say('ls-s15q'),
      ask({
        kind: 'entry',
        fields: ['n'],
        expect: [8, 11],
        form: 'exact',
        rules: [{ when: 'else', line: 'ls-s15no' }],
        explicit: 'ls-count',
        assist: pv('r', { count: true }),
        ok: 'ls-s15ok',
        okPatch: pv('r', { label: L('8', '11', { tone: 'good' }), count: false }),
      }),
    ],
  },
  {
    id: 'S16',
    chapter: 3,
    title: 'Equation — 3/11 + 5/11 = 8/11 linked to each contribution',
    scene: scene(
      { p: PURPLE_3_11({ layers: [], ghost: true, ...SIZE('md') }), plus: op('+'), g: GREEN_5_11({ layers: [], ghost: true, ...SIZE('md') }), arrow: op('→'), r: MIX_8_11(SIZE('md')) },
      ['p', 'plus', 'g', 'arrow', 'r'],
      { board: eq([f('3', '11'), o('+'), f('5', '11'), o('='), f('8', '11', 'result')], 0) },
    ),
    beats: [
      say('ls-s16a', [
        cue('3/11', { board: { shown: 1, hl: ['0'] }, items: { p: { glow: true }, r: { outline: [0, 3] } } }),
        cue('5/11', { board: { shown: 3, hl: ['2'] }, items: { p: { glow: false }, g: { glow: true }, r: { outline: [3, 8] } } }),
        cue('8/11.', { board: { shown: 5, hl: ['4'] }, items: { g: { glow: false }, r: { outline: [0, 8] } } }),
      ]),
      say('ls-s16b', [cue('part', { board: { hl: ['0d', '2d', '4d'] }, items: { r: { outline: null, allParts: true } } })]),
    ],
  },
  {
    id: 'S17',
    chapter: 3,
    title: 'Rule — (3 + 5)/11, the denominator stays',
    scene: scene({ r: MIX_8_11(SIZE('md')) }, ['r'], { board: eq([f('3', '11'), o('+'), f('5', '11'), o('='), f('3 + 5', '11'), o('='), f('8', '11', 'result')], 3) }),
    beats: [
      say('ls-s17a', [cue('numerators', { board: { shown: 5, hl: ['0n', '2n', '4n'] } }), cue('denominator', { board: { hl: ['0d', '2d', '4d'] } })]),
      set({ board: { shown: 7, hl: ['6'] } }, 800, 'sparkle'),
      say('ls-s17b', [cue('size.', pv('r', { allParts: true }))]),
    ],
  },
  {
    id: 'S18',
    chapter: 3,
    title: 'Visual practice — predict the level of 2/8 + 3/8',
    scene: scene(
      { a: vessel(8, layer(2, POTION.teal), { label: L('2', '8'), ...SIZE('lg') }), plus: op('+'), b: vessel(8, layer(3, POTION.pink), { label: L('3', '8'), ...SIZE('lg') }), arrow: op('→'), r: vessel(8, [], { label: L('?', '8'), pick: true, ...SIZE('lg') }) },
      ['a', 'plus', 'b', 'arrow', 'r'],
    ),
    beats: [
      say('ls-s18q'),
      say('ls-s18how', [], { pause: 200 }),
      ask({
        kind: 'pick',
        vessel: 'r',
        expect: 5,
        rules: [{ when: 'else', line: 'ls-s18no' }],
        explicit: 'ls-s18x',
        assist: pvs({ a: { count: true }, b: { count: true } }),
        ok: 'ls-s18ok',
        okPatch: pvs({ r: { pick: false, startMark: 5 }, a: { count: false }, b: { count: false } }),
        okBeats: [cast, move('a', 'r', 2), move('b', 'r', 3), set(pvs({ a: { ghost: true }, b: { ghost: true }, r: { startMark: null, label: L('5', '8', { tone: 'good' }) } }), 400)],
      }),
    ],
  },
  {
    id: 'S19',
    chapter: 3,
    title: 'Extend the same mixture — 8/11 + 2/11',
    scene: scene({ r: MIX_8_11(SIZE('lg')), plus: op('+'), c: vessel(11, layer(2, POTION.pink), { label: L('2', '11'), ...SIZE('lg') }) }, ['r', 'plus', 'c']),
    beats: [say('ls-s19'), act(LESSON_LABELS.mix, 'drop'), set(pv('r', { label: L(null, '11') })), cast, move('c', 'r', 2)],
    then: 'auto',
  },
  {
    id: 'S20',
    chapter: 3,
    title: 'Three addends — 3/11 + 5/11 + 2/11 = 10/11, blended orange',
    scene: scene(
      { r: vessel(11, [{ u: 3, c: POTION.purple }, { u: 5, c: POTION.green }, { u: 2, c: POTION.pink }], { label: L('10', '11'), ...SIZE('md') }) },
      ['r'],
      { board: eq([f('3', '11'), o('+'), f('5', '11'), o('+'), f('2', '11'), o('='), f('10', '11', 'result')], 0) },
    ),
    beats: [
      set({ board: { shown: 5 } }, 700, 'sparkle'),
      say('ls-s20a', [
        cue('10/11!', { board: { shown: 7, hl: ['6'] } }),
        cue('adding', { board: { hl: ['0n'] } }, 0),
        cue('all', { board: { hl: ['0n', '2n'] } }),
        cue('numerators.', { board: { hl: ['0n', '2n', '4n'] } }),
      ]),
      say('ls-s20b', [cue('denominator', { board: { hl: ['0d', '2d', '4d', '6d'] } })]),
      set(pv('r', { blend: POTION.orange }), 1600, 'sparkle'),
    ],
  },
  {
    id: 'S21',
    chapter: 3,
    title: 'Independent practice — 1/12 + 2/12 + 4/12',
    scene: scene({}, [], { board: eq([f('1', '12'), o('+'), f('2', '12'), o('+'), f('4', '12'), o('='), f('#n', '#d')]) }),
    beats: [
      say('ls-s21q'),
      ask({
        kind: 'entry',
        fields: ['n', 'd'],
        expect: [7, 12],
        form: 'exact',
        rules: [
          { when: 'numWrong', line: 'ls-s21n' },
          { when: 'denWrong', line: 'ls-s21d' },
          { when: 'bothWrong', line: 'ls-s21b' },
          { when: 'equivalent', line: 'ls-s40eq' },
        ],
        explicit: 'ls-s21x',
        ok: 'ls-s21ok',
        okPatch: { board: eq([f('1', '12'), o('+'), f('2', '12'), o('+'), f('4', '12'), o('='), f('1 + 2 + 4', '12'), o('='), f('7', '12', 'result')]) },
        okCues: [
          cue('one,', { board: { hl: ['0n'] } }),
          cue('two', { board: { hl: ['0n', '2n'] } }),
          cue('four,', { board: { hl: ['0n', '2n', '4n', '6n'] } }),
          cue('twelve', { board: { hl: ['0d', '2d', '4d', '6d', '8d'] } }),
        ],
      }),
    ],
  },

  // =============================================================== Chapter 4 — more than one whole
  {
    id: 'S22',
    chapter: 4,
    title: 'Predict — will 5/9 and 8/9 fit in one jug?',
    scene: scene(
      { a: vessel(9, layer(5, POTION.purple), { label: L('5', '9'), ...SIZE('md') }), plus: op('+'), b: vessel(9, layer(8, POTION.green), { label: L('8', '9'), ...SIZE('md') }), arrow: op('→'), r: vessel(9, [], { label: L(null, '9'), ...SIZE('md') }), r2: vessel(9, [], { label: L(null, '9'), hidden: true, ...SIZE('md') }) },
      ['a', 'plus', 'b', 'arrow', 'r', 'r2'],
    ),
    beats: [
      say('ls-s22q'),
      ask({
        kind: 'choice',
        options: [
          { id: 'yes', label: 'Yes' },
          { id: 'no', label: 'No' },
        ],
        correct: null,
        rules: [],
        ok: 'ls-s22yes',
        okBy: { yes: 'ls-s22yes', no: 'ls-s22no' },
      }),
    ],
    then: 'auto',
  },
  {
    id: 'S23',
    chapter: 4,
    title: 'Beyond one whole — 9/9 fills one jug, 4/9 a second: 13/9',
    scene: scene(
      { a: vessel(9, layer(5, POTION.purple), { label: L('5', '9'), ...SIZE('md') }), plus: op('+'), b: vessel(9, layer(8, POTION.green), { label: L('8', '9'), ...SIZE('md') }), arrow: op('→'), r: vessel(9, [], { label: L(null, '9'), ...SIZE('md') }), r2: vessel(9, [], { label: L(null, '9'), hidden: true, ...SIZE('md') }) },
      ['a', 'plus', 'b', 'arrow', 'r', 'r2'],
    ),
    beats: [
      say('ls-s23i'),
      act(LESSON_LABELS.mix, 'drop'),
      cast,
      move('a', 'r', 5),
      move('b', 'r', 4),
      set(pv('r', { label: L('9', '9'), whole: true }), 500),
      say('ls-s23a'),
      set(pvs({ r: { whole: false }, r2: { hidden: false } }), 700, 'sparkle'),
      move('b', 'r2', 4),
      set({ items: { r2: { label: L('4', '9') }, a: { ghost: true }, b: { ghost: true } }, board: eq([f('13', '9', 'result'), o('='), f('9', '9'), o('+'), f('4', '9')]) }, 800, 'sparkle'),
      say('ls-s23b', [cue('4/9', { board: { hl: ['4'] }, items: { r2: { glow: true } } }), cue('13/9.', { board: { hl: ['0'] }, items: { r2: { glow: false } } })]),
    ],
  },
  {
    id: 'S24',
    chapter: 4,
    title: 'Practice — 4/5 + 3/5: choose 7/5, then see 5/5 and 2/5',
    scene: scene(
      { a: vessel(5, layer(4, POTION.teal), { label: L('4', '5'), ...SIZE('md') }), plus: op('+'), b: vessel(5, layer(3, POTION.pink), { label: L('3', '5'), ...SIZE('md') }), arrow: op('→', true), r: vessel(5, [], { hidden: true, ...SIZE('md') }), r2: vessel(5, [], { hidden: true, ...SIZE('md') }) },
      ['a', 'plus', 'b', 'arrow', 'r', 'r2'],
      { cards: [card('c-7-10', '7', '10'), card('c-7-5', '7', '5'), card('c-1-5', '1', '5')] },
    ),
    beats: [
      say('ls-s24q'),
      ask({
        kind: 'cards',
        correct: ['c-7-5'],
        rules: [
          { when: { choice: 'c-7-10' }, line: 'ls-s24w10' },
          { when: { choice: 'c-1-5' }, line: 'ls-s24w1' },
        ],
        ok: 'ls-s24ok',
        okBeats: [
          set({ cards: null, items: { arrow: { hidden: false }, r: { hidden: false }, r2: { hidden: false } } }, 700, 'sparkle'),
          cast,
          move('a', 'r', 4),
          move('b', 'r', 1),
          set(pv('r', { label: L('5', '5'), whole: true }), 400),
          move('b', 'r2', 2),
          set({ items: { r: { whole: false }, r2: { label: L('2', '5') }, a: { ghost: true }, b: { ghost: true } }, board: eq([f('4', '5'), o('+'), f('3', '5'), o('='), f('7', '5', 'result'), o('='), f('5', '5'), o('+'), f('2', '5')]) }, 600),
        ],
        okCues: [cue('Five-fifths', { board: { hl: ['6'] }, items: { r: { glow: true } } }), cue('two-fifths', { board: { hl: ['8'] }, items: { r: { glow: false }, r2: { glow: true } } })],
      }),
    ],
  },
  {
    id: 'S24A',
    chapter: 4,
    title: 'Gameplay bridge — Bolt’s 7/8 order: how much more than 3/8?',
    scene: scene(
      { bottle: { kind: 'bottle', color: POTION.sky }, cup: vessel(8, layer(3, POTION.sky), { label: L('3', '8'), target: 7, targetLabel: 'Target 7/8', ...SIZE('md') }) },
      ['bottle', 'cup'],
      {
        order: { who: 'bolt', name: 'Bolt', n: 7, d: 8 },
        board: eq([f('3', '8'), o('+'), f('#n', '8'), o('='), f('7', '8')]),
      },
    ),
    beats: [
      wait(500),
      say('ls-s24aq'),
      ask({
        kind: 'entry',
        fields: ['n'],
        expect: [4, 8],
        form: 'exact',
        rules: [{ when: 'else', line: 'ls-s24ano' }],
        explicit: 'ls-s24ax',
        assist: pv('cup', { outline: [3, 7] }),
        ok: 'ls-s24aok',
        okPatch: { board: eq([f('3', '8'), o('+'), f('4', '8'), o('='), f('7', '8')]), items: { cup: { outline: null } } },
      }),
      cast,
      move('bottle', 'cup', 4),
      set({ items: { cup: { label: L('7', '8', { tone: 'good' }), target: null } }, board: { hl: ['4'] } }, 700, 'success'),
      say('ls-s24adone', [], { tone: 'happy' }),
    ],
  },

  // =============================================================== Chapter 5 — subtracting like fractions
  {
    id: 'S25',
    chapter: 5,
    title: 'Return to the mixture — the orange 10/11 from S20',
    scene: scene({ r: ORANGE_10_11(SIZE('lg')) }, ['r']),
    beats: [say('ls-s25')],
  },
  {
    id: 'S26',
    chapter: 5,
    title: 'Remove four parts — into an identical empty jug',
    scene: scene({ r: ORANGE_10_11(SIZE('lg')), arrow: op('→'), x: vessel(11, [], { label: L(null, '11'), ...SIZE('lg') }) }, ['r', 'arrow', 'x']),
    beats: [
      say('ls-s26', [cue('4/11', pv('r', { outline: [6, 10], outlineTone: 'remove' }))]),
      act(LESSON_LABELS.remove, 'minus'),
      cast,
      // The old label goes as the potion leaves (no moment showing 10/11 on 6 parts).
      set(pv('r', { outline: null, label: L(null, '11') })),
      move('r', 'x', 4),
      set(pvs({ r: { tag: 'Remaining' }, x: { label: L('4', '11'), tag: 'Removed' } }), 300),
    ],
    then: 'auto',
  },
  {
    id: 'S27',
    chapter: 5,
    title: 'Find what remains — ?/11',
    scene: scene({ r: vessel(11, layer(6, POTION.orange), { label: L('#n', '11'), tag: 'Remaining', ...SIZE('lg') }), arrow: op('→'), x: vessel(11, layer(4, POTION.orange), { label: L('4', '11'), tag: 'Removed', ...SIZE('lg') }) }, ['r', 'arrow', 'x']),
    beats: [
      say('ls-s27q'),
      ask({
        kind: 'entry',
        fields: ['n'],
        expect: [6, 11],
        form: 'exact',
        rules: [
          { when: { n: 4 }, line: 'ls-s27w4' },
          { when: 'else', line: 'ls-s27no' },
        ],
        explicit: 'ls-count',
        assist: pv('r', { count: true }),
        ok: 'ls-s27ok',
        okPatch: pv('r', { label: L('6', '11', { tone: 'good' }), count: false }),
      }),
    ],
  },
  {
    id: 'S28',
    chapter: 5,
    title: 'Equation — 10/11 − 4/11 = 6/11 linked to start, removed, remaining',
    scene: scene(
      { r: vessel(11, layer(6, POTION.orange), { label: L('6', '11'), tag: 'Remaining', ...SIZE('md') }), arrow: op('→'), x: vessel(11, layer(4, POTION.orange), { label: L('4', '11'), tag: 'Removed', ...SIZE('md') }) },
      ['r', 'arrow', 'x'],
      { board: eq([f('10', '11'), o('−'), f('4', '11'), o('='), f('6', '11', 'result')], 0) },
    ),
    beats: [
      say('ls-s28a', [
        cue('10/11', { board: { shown: 1, hl: ['0'] }, items: { r: { startMark: 10, outline: [0, 10] } } }),
        cue('4/11', { board: { shown: 3, hl: ['2'] }, items: { r: { outline: null }, x: { glow: true } } }),
        cue('6/11.', { board: { shown: 5, hl: ['4'] }, items: { x: { glow: false }, r: { glow: true } } }),
      ]),
      say('ls-s28b', [cue('size.', pvs({ r: { glow: false, allParts: true }, x: { allParts: true } }))]),
    ],
  },
  {
    id: 'S29',
    chapter: 5,
    title: 'Rule — (10 − 4)/11, the denominator stays',
    scene: scene({ r: vessel(11, layer(6, POTION.orange), { label: L('6', '11'), ...SIZE('md') }) }, ['r'], { board: eq([f('10', '11'), o('−'), f('4', '11'), o('='), f('10 − 4', '11'), o('='), f('6', '11', 'result')], 3) }),
    beats: [
      say('ls-s29', [
        cue('subtract', { board: { hl: ['0n'] } }),
        cue('fractions,', { board: { hl: ['0n', '2n'] } }),
        cue('numerators', { board: { shown: 5, hl: ['0n', '2n', '4n'] } }),
        cue('denominator', { board: { hl: ['0d', '2d', '4d'] } }),
      ]),
      set({ board: { shown: 7, hl: ['6'] } }, 800, 'sparkle'),
    ],
  },
  {
    id: 'S30',
    chapter: 5,
    title: 'Visual practice — 7/8 take away 4/8: predict what remains',
    scene: scene(
      {
        s: vessel(8, layer(7, POTION.pink), { label: L('7', '8'), tag: 'Start', ...SIZE('lg') }),
        minus: op('−'),
        x: vessel(8, [], { label: L('4', '8'), tag: 'Take away', target: 4, ...SIZE('lg') }),
        arrow: op('→'),
        r: vessel(8, [], { label: L('?', '8'), tag: 'Remaining', pick: true, ...SIZE('lg') }),
      },
      ['s', 'minus', 'x', 'arrow', 'r'],
    ),
    beats: [
      say('ls-s30q'),
      say('ls-s30how', [], { pause: 200 }),
      ask({
        kind: 'pick',
        vessel: 'r',
        expect: 3,
        rules: [
          { when: { pick: 4 }, line: 'ls-s30w4' },
          { when: 'else', line: 'ls-s30no' },
        ],
        explicit: 'ls-s30x',
        assist: pv('s', { count: true }),
        ok: 'ls-s30ok',
        okPatch: pvs({ r: { pick: false, startMark: 3 }, s: { count: false } }),
        okBeats: [cast, move('s', 'x', 4), set(pv('x', { target: null }), 200), move('s', 'r', 3), set(pvs({ s: { ghost: true }, r: { startMark: null, label: L('3', '8', { tone: 'good' }) } }), 400)],
      }),
    ],
  },
  {
    id: 'S31',
    chapter: 5,
    title: 'Independent practice — 8/9 − 3/9',
    scene: scene({}, [], { board: eq([f('8', '9'), o('−'), f('3', '9'), o('='), f('#n', '#d')]) }),
    beats: [
      say('ls-s31q'),
      ask({
        kind: 'entry',
        fields: ['n', 'd'],
        expect: [5, 9],
        form: 'exact',
        rules: [
          { when: 'numWrong', line: 'ls-s31n' },
          { when: 'denWrong', line: 'ls-s31d' },
          { when: 'bothWrong', line: 'ls-s31b' },
          { when: 'equivalent', line: 'ls-s31eq' },
        ],
        explicit: 'ls-s31x',
        ok: 'ls-s31ok',
        okPatch: { board: eq([f('8', '9'), o('−'), f('3', '9'), o('='), f('8 − 3', '9'), o('='), f('5', '9', 'result')]) },
      }),
    ],
  },

  // =============================================================== Chapter 6 — how much to take away
  {
    id: 'S32',
    chapter: 6,
    title: 'Customer target — Tutu needs 6/11 from 10/11',
    scene: scene(
      { s: ORANGE_10_11({ target: 6, targetLabel: 'Target 6/11', ...SIZE('md') }), x: vessel(11, [], { hidden: true, ...SIZE('md') }) },
      ['s', 'x'],
      { order: { who: 'tutu', name: 'Tutu', n: 6, d: 11 }, board: eq([f('10', '11'), o('−'), f('#n', '11'), o('='), f('6', '11')]) },
    ),
    beats: [
      wait(500),
      say('ls-s32q'),
      ask({
        kind: 'entry',
        fields: ['n'],
        expect: [4, 11],
        form: 'exact',
        rules: [
          { when: { n: 6 }, line: 'ls-s32w6' },
          { when: 'else', line: 'ls-s32no' },
        ],
        explicit: 'ls-s32x',
        assist: pv('s', { count: true, outline: [6, 10], outlineTone: 'remove' }),
        ok: 'ls-s32ok',
        okPatch: { board: eq([f('10', '11'), o('−'), f('4', '11'), o('='), f('6', '11')]), items: { s: { count: false, outline: null } } },
      }),
    ],
    then: 'auto',
  },
  {
    id: 'S33',
    chapter: 6,
    title: 'Reach the target — four parts out, settles at 6/11; Tutu smiles',
    scene: scene(
      { s: ORANGE_10_11({ target: 6, targetLabel: 'Target 6/11', ...SIZE('md') }), x: vessel(11, [], { hidden: true, ...SIZE('md') }) },
      ['s', 'x'],
      { order: { who: 'tutu', name: 'Tutu', n: 6, d: 11 }, board: eq([f('10', '11'), o('−'), f('4', '11'), o('='), f('6', '11', 'result')]) },
    ),
    beats: [
      set(pv('x', { hidden: false, tag: 'Removed' }), 600, 'sparkle'),
      cast,
      move('s', 'x', 4),
      set({ items: { s: { label: L('6', '11', { tone: 'good' }), target: null }, x: { label: L('4', '11') } }, board: { hl: ['4'] } }, 700, 'success'),
      say('ls-s33', [], { tone: 'happy' }),
    ],
  },
  {
    id: 'S34',
    chapter: 6,
    title: 'Independent missing amount — 11/12 − ?/12 = 5/12',
    scene: scene(
      { s: vessel(12, layer(11, POTION.lime), { label: L('11', '12'), target: 5, targetLabel: 'Target 5/12', ...SIZE('md') }), x: vessel(12, [], { hidden: true, ...SIZE('md') }) },
      ['s', 'x'],
      { board: eq([f('11', '12'), o('−'), f('#n', '12'), o('='), f('5', '12')]) },
    ),
    beats: [
      say('ls-s34q'),
      ask({
        kind: 'entry',
        fields: ['n'],
        expect: [6, 12],
        form: 'exact',
        rules: [
          { when: { n: 5 }, line: 'ls-s34w5' },
          { when: 'else', line: 'ls-s34no' },
        ],
        explicit: 'ls-s32x',
        assist: pv('s', { count: true, outline: [5, 11], outlineTone: 'remove' }),
        ok: 'ls-s34ok',
        okPatch: { board: eq([f('11', '12'), o('−'), f('6', '12'), o('='), f('5', '12', 'result')]), items: { s: { count: false, outline: null } } },
        okBeats: [set(pv('x', { hidden: false, tag: 'Removed' }), 500, 'sparkle'), cast, move('s', 'x', 6), set(pvs({ s: { label: L('5', '12', { tone: 'good' }), target: null }, x: { label: L('6', '12') } }), 400)],
      }),
    ],
  },

  // =============================================================== Chapter 7 — equivalent fractions
  {
    id: 'S35',
    chapter: 7,
    title: 'Starting amount — 1/4',
    scene: scene({ q: vessel(4, layer(1, POTION.teal), { label: L('1', '4'), ...SIZE('lg') }) }, ['q']),
    beats: [say('ls-s35', [cue('1/4', pv('q', { label: L('1', '4', { hl: 'nd' }) }))])],
  },
  {
    id: 'S36',
    chapter: 7,
    title: 'Split each part into two — eight parts, same height',
    scene: scene({ q: vessel(4, layer(1, POTION.teal), { label: L('?', '?'), ...SIZE('lg') }) }, ['q']),
    beats: [say('ls-s36'), cast, split('q', 8)],
    then: 'auto',
  },
  {
    id: 'S37',
    chapter: 7,
    title: 'Identify eighths — type 2/8',
    scene: scene({ q: vessel(8, layer(2, POTION.teal), { label: L('#n', '#d'), ...SIZE('lg') }) }, ['q']),
    beats: [
      say('ls-s37q'),
      ask({
        kind: 'entry',
        fields: ['n', 'd'],
        expect: [2, 8],
        form: 'exact',
        rules: [
          { when: { is: [1, 4] }, line: 'ls-s37eq' },
          { when: 'else', line: 'ls-countboth' },
        ],
        explicit: 'ls-count',
        assist: pv('q', { count: true }),
        ok: 'ls-s37ok',
        okPatch: pv('q', { label: L('2', '8', { tone: 'good' }), count: false }),
      }),
    ],
  },
  {
    id: 'S38',
    chapter: 7,
    title: 'Compare — 1/4 and 2/8 at the same height',
    scene: scene({ one: vessel(4, layer(1, POTION.teal), { label: L('1', '4'), ...SIZE('lg') }), same: op('=', true), q: vessel(8, layer(2, POTION.teal), { label: L('2', '8'), ...SIZE('lg') }) }, ['one', 'same', 'q']),
    beats: [set({ link: { kind: 'level', ids: ['one', 'q'], at: 0.25 } }, 900), say('ls-s38', [cue('same', { items: { same: { hidden: false } } })])],
  },
  {
    id: 'S39',
    chapter: 7,
    title: 'Split each part into three — back to the 4-part jug; twelve parts',
    scene: scene({ one: vessel(4, layer(1, POTION.teal), { label: L('?', '?'), ...SIZE('lg') }) }, ['one']),
    beats: [say('ls-s39'), cast, split('one', 12)],
    then: 'auto',
  },
  {
    id: 'S40',
    chapter: 7,
    title: 'Identify twelfths — type 3/12',
    scene: scene({ one: vessel(12, layer(3, POTION.teal), { label: L('#n', '#d'), ...SIZE('lg') }) }, ['one']),
    beats: [
      say('ls-s37q'),
      ask({
        kind: 'entry',
        fields: ['n', 'd'],
        expect: [3, 12],
        form: 'exact',
        rules: [
          { when: { is: [1, 4] }, line: 'ls-s40eq' },
          { when: { is: [2, 8] }, line: 'ls-s40eq' },
          { when: 'else', line: 'ls-countboth' },
        ],
        explicit: 'ls-count',
        assist: pv('one', { count: true }),
        ok: 'ls-s40ok',
        okPatch: pv('one', { label: L('3', '12', { tone: 'good' }), count: false }),
      }),
    ],
  },
  {
    id: 'S41',
    chapter: 7,
    title: 'Equivalent fractions — 1/4 = 2/8 = 3/12, ×2 and ×3',
    scene: scene(
      { a: vessel(4, layer(1, POTION.teal), { label: L('1', '4'), ...SIZE('md') }), b: vessel(8, layer(2, POTION.teal), { label: L('2', '8'), ...SIZE('md') }), c: vessel(12, layer(3, POTION.teal), { label: L('3', '12'), ...SIZE('md') }) },
      ['a', 'b', 'c'],
      { board: eq([f('1', '4'), o('='), f('2', '8'), o('='), f('3', '12')], 0) },
    ),
    beats: [
      set({ link: { kind: 'level', ids: ['a', 'b', 'c'], at: 0.25 } }, 900),
      set({ board: { shown: 5 } }, 800, 'sparkle'),
      say('ls-s41a', [cue('equivalent', { title: 'Equivalent fractions' })]),
      say('ls-s41b', [cue('Multiplying', { board: { badges: { 2: '×2' }, hl: ['2'] } }), cue('same', { board: { badges: { 2: '×2', 4: '×3' }, hl: ['2', '4'] } }), cue('amount.', { board: { hl: [] } })]),
    ],
  },
  {
    id: 'S42',
    chapter: 7,
    title: 'Selection challenge — tap both fractions equal to 1/3',
    scene: scene({ third: vessel(3, layer(1, POTION.purple), { label: L('1', '3'), ...SIZE('lg') }) }, ['third'], { cards: [card('c-2-6', '2', '6'), card('c-3-6', '3', '6'), card('c-3-9', '3', '9'), card('c-2-9', '2', '9')] }),
    beats: [
      say('ls-s42q'),
      ask({
        kind: 'cards',
        correct: ['c-2-6', 'c-3-9'],
        each: 'ls-s42each',
        rules: [
          { when: { choice: 'c-3-6' }, line: 'ls-s42w36' },
          { when: { choice: 'c-2-9' }, line: 'ls-s42w29' },
        ],
        ok: 'ls-s42ok',
      }),
    ],
  },

  // =============================================================== Chapter 8 — lowest terms
  {
    id: 'S43',
    chapter: 8,
    title: 'Smaller terms — the same 8/10, smaller numbers?',
    scene: scene({ t: vessel(10, layer(8, POTION.sky), { label: L('8', '10'), ...SIZE('lg') }) }, ['t']),
    beats: [say('ls-s43', [cue('smaller', pv('t', { label: L('8', '10', { hl: 'nd' }) }))])],
  },
  {
    id: 'S44',
    chapter: 8,
    title: 'Factors of 8 and 10',
    scene: scene({ t: vessel(10, layer(8, POTION.sky), { label: L('8', '10'), ...SIZE('lg') }) }, ['t'], { factors: factorPanel([['Factors of 8', [1, 2, 4, 8], 0], ['Factors of 10', [1, 2, 5, 10], 0]]) }),
    beats: [
      say('ls-s44b', [cue('factor', { factors: factorPanel([['Factors of 8', [1, 2, 4, 8], 0], ['Factors of 10', [1, 2, 5, 10], 0]], [], null, 'A factor divides a number exactly.') })]),
      say('ls-s44a', [
        cue('eight', { factors: factorPanel([['Factors of 8', [1, 2, 4, 8], 4], ['Factors of 10', [1, 2, 5, 10], 0]], [], null, 'A factor divides a number exactly.') }),
        cue('ten.', { factors: factorPanel([['Factors of 8', [1, 2, 4, 8], 4], ['Factors of 10', [1, 2, 5, 10], 4]], [], null, 'A factor divides a number exactly.') }),
      ]),
    ],
  },
  {
    id: 'S45',
    chapter: 8,
    title: 'Highest common factor = 2',
    scene: scene({ t: vessel(10, layer(8, POTION.sky), { label: L('8', '10'), ...SIZE('lg') }) }, ['t'], { factors: factorPanel([['Factors of 8', [1, 2, 4, 8], 4], ['Factors of 10', [1, 2, 5, 10], 4]]) }),
    beats: [
      say('ls-s45a', [cue('One', { factors: factorPanel([['Factors of 8', [1, 2, 4, 8], 4], ['Factors of 10', [1, 2, 5, 10], 4]], [1]) }), cue('two', { factors: factorPanel([['Factors of 8', [1, 2, 4, 8], 4], ['Factors of 10', [1, 2, 5, 10], 4]], [1, 2]) })]),
      say('ls-s45b', [cue('highest', { factors: factorPanel([['Factors of 8', [1, 2, 4, 8], 4], ['Factors of 10', [1, 2, 5, 10], 4]], [1, 2], 2, 'Highest common factor = 2') })]),
    ],
  },
  {
    id: 'S46',
    chapter: 8,
    title: 'Divide both by 2 — 8/10 = 4/5, sections merge, height unchanged',
    scene: scene({ t: vessel(10, layer(8, POTION.sky), { label: L('8', '10'), ...SIZE('md') }) }, ['t'], { board: eq([f('8', '10'), o('='), f('8 ÷ 2', '10 ÷ 2'), o('='), f('4', '5', 'result')], 1) }),
    beats: [
      say('ls-s46a', [cue('Divide', { board: { shown: 3, hl: ['2n', '2d'] } })]),
      set({ board: { shown: 5, hl: ['4'] } }, 800, 'sparkle'),
      cast,
      split('t', 5),
      set(pv('t', { label: L('4', '5', { tone: 'good' }) }), 400),
      say('ls-s46b', [cue('8/10', { board: { hl: ['0'] } }), cue('4/5.', { board: { hl: ['4'] } })]),
      say('ls-s46c'),
    ],
  },
  {
    id: 'S47',
    chapter: 8,
    title: 'Lowest terms — 4 and 5 share only 1',
    scene: scene({ t: vessel(5, layer(4, POTION.sky), { label: L('4', '5'), ...SIZE('lg') }) }, ['t'], { factors: factorPanel([['Factors of 4', [1, 2, 4], 3], ['Factors of 5', [1, 5], 2]]) }),
    beats: [say('ls-s47', [cue('common', { factors: factorPanel([['Factors of 4', [1, 2, 4], 3], ['Factors of 5', [1, 5], 2]], [1]) }), cue('one.', { title: 'Lowest terms' })]), say('ls-s47b')],
  },
  {
    id: 'S48',
    chapter: 8,
    title: 'HCF challenge — 6 and 12: choose 2, 3 or 6',
    scene: scene({ h: vessel(12, layer(6, POTION.pink), { label: L('6', '12'), ...SIZE('lg') }) }, ['h'], { factors: factorPanel([['Factors of 6', [1, 2, 3, 6], 4], ['Factors of 12', [1, 2, 3, 4, 6, 12], 6]]) }),
    beats: [
      say('ls-s48q'),
      ask({
        kind: 'choice',
        runes: true,
        options: [
          { id: '2', label: '2' },
          { id: '3', label: '3' },
          { id: '6', label: '6' },
        ],
        correct: '6',
        rules: [{ when: 'else', line: 'ls-s48no' }],
        ok: 'ls-s48ok',
        okPatch: { factors: factorPanel([['Factors of 6', [1, 2, 3, 6], 4], ['Factors of 12', [1, 2, 3, 4, 6, 12], 6]], [6], 6, 'Highest common factor = 6') },
      }),
    ],
  },
  {
    id: 'S49',
    chapter: 8,
    title: 'Simplification — 6/12 = (6 ÷ 6)/(12 ÷ 6) = 1/2, liquid stays halfway',
    scene: scene({ h: vessel(12, layer(6, POTION.pink), { label: L('6', '12'), ...SIZE('md') }) }, ['h'], { board: eq([f('6', '12'), o('='), f('6 ÷ 6', '12 ÷ 6'), o('='), f('1', '2', 'result')], 1) }),
    beats: [
      say('ls-s49a', [cue('Divide', { board: { shown: 3, hl: ['2n', '2d'] } })]),
      set({ board: { shown: 5, hl: ['4'] } }, 800, 'sparkle'),
      cast,
      split('h', 2),
      set(pv('h', { label: L('1', '2', { tone: 'good' }) }), 400),
      say('ls-s49b', [cue('6/12', { board: { hl: ['0'] } }), cue('1/2.', { board: { hl: ['4'] } })]),
    ],
  },
  {
    id: 'S50',
    chapter: 8,
    title: 'Independent simplify — 9/12 in lowest terms',
    scene: scene({}, [], { board: eq([f('9', '12'), o('='), f('#n', '#d')]) }),
    beats: [
      say('ls-s50q'),
      ask({
        kind: 'entry',
        fields: ['n', 'd'],
        expect: [3, 4],
        form: 'lowest',
        rules: [
          { when: { is: [9, 12] }, line: 'ls-s50same' },
          { when: 'reducible', line: 'ls-s50more' },
          { when: 'else', line: 'ls-s50no' },
        ],
        explicit: 'ls-s50x',
        // From the second miss the factor runes come back, as in S44–S48: the common factors light
        // up and three, the highest, is ringed while Willa names it.
        assist: { factors: factorPanel([['Factors of 9', [1, 3, 9], 3], ['Factors of 12', [1, 2, 3, 4, 6, 12], 6]], [1, 3], 3, 'Highest common factor = 3') },
        ok: 'ls-s50ok',
        okPatch: { board: eq([f('9', '12'), o('='), f('9 ÷ 3', '12 ÷ 3'), o('='), f('3', '4', 'result')], 5, { hl: ['2n', '2d'] }), factors: null },
      }),
    ],
  },
  {
    id: 'S51',
    chapter: 8,
    title: 'Subtract then simplify — 7/10 − 3/10 = 4/10 = 2/5',
    scene: scene(
      { a: vessel(10, layer(7, POTION.apricot), { label: L('7', '10'), ...SIZE('md') }), x: vessel(10, [], { hidden: true, ...SIZE('md') }) },
      ['a', 'x'],
      { board: eq([f('7', '10'), o('−'), f('3', '10'), o('='), f('#n', '10'), o('='), f(null, null)]) },
    ),
    beats: [
      say('ls-s51q'),
      ask({
        kind: 'entry',
        fields: ['n'],
        expect: [4, 10],
        form: 'exact',
        rules: [{ when: 'else', line: 'ls-s51no1' }],
        ok: 'ls-s51ok1',
        okPatch: { board: eq([f('7', '10'), o('−'), f('3', '10'), o('='), f('4', '10'), o('='), f(null, null)]) },
        okBeats: [set(pv('x', { hidden: false, tag: 'Removed' }), 500, 'sparkle'), cast, move('a', 'x', 3), set(pvs({ a: { label: L('4', '10') }, x: { label: L('3', '10') } }), 300)],
      }),
      set({ board: eq([f('7', '10'), o('−'), f('3', '10'), o('='), f('4', '10'), o('='), f('#n', '#d')]) }, 300),
      ask({
        kind: 'entry',
        fields: ['n', 'd'],
        expect: [2, 5],
        form: 'lowest',
        rules: [
          { when: { is: [4, 10] }, line: 'ls-s50same' },
          { when: 'reducible', line: 'ls-s50more' },
          { when: 'else', line: 'ls-s51no2' },
        ],
        explicit: 'ls-s51x',
        ok: 'ls-s51ok2',
        okPatch: { board: eq([f('7', '10'), o('−'), f('3', '10'), o('='), f('4', '10'), o('='), f('2', '5', 'result')], 7, { hl: ['6'] }) },
        okBeats: [cast, split('a', 5), set(pv('a', { label: L('2', '5', { tone: 'good' }) }), 300)],
      }),
    ],
  },
  {
    id: 'S51A',
    chapter: 8,
    title: 'Addition bridge — 2/8 + 4/8 = 6/8 = 3/4',
    scene: scene(
      { a: vessel(8, layer(2, POTION.teal), { label: L('2', '8'), ...SIZE('md') }), plus: op('+'), b: vessel(8, layer(4, POTION.pink), { label: L('4', '8'), ...SIZE('md') }), arrow: op('→'), r: vessel(8, [], { label: L(null, '8'), ...SIZE('md') }) },
      ['a', 'plus', 'b', 'arrow', 'r'],
      { board: eq([f('2', '8'), o('+'), f('4', '8'), o('='), f('6', '8'), o('='), f('3', '4', 'result')], 0) },
    ),
    beats: [
      say('ls-s51aa'),
      act(LESSON_LABELS.mix, 'drop'),
      cast,
      move('a', 'r', 2),
      move('b', 'r', 4),
      set({ items: { r: { label: L('6', '8') }, a: { ghost: true }, b: { ghost: true } }, board: { shown: 5 } }, 600),
      say('ls-s51ab', [cue('6/8.', { board: { hl: ['4'] } })]),
      cast,
      split('r', 4),
      set({ items: { r: { label: L('3', '4', { tone: 'good' }) } }, board: { shown: 7, hl: ['6'] } }, 600, 'sparkle'),
      say('ls-s51ac'),
    ],
  },

  // =============================================================== Chapter 9 — knowledge cards, then open
  {
    id: 'S52',
    chapter: 9,
    title: 'Final recall — seven knowledge cards into the spellbook',
    scene: scene({}, [], { dim: true }),
    beats: [say('ls-s52i'), { b: 'recall' }, say('ls-s52end', [], { tone: 'happy', willa: 'happy' })],
    then: 'auto',
  },
  {
    id: 'S53',
    chapter: 9,
    title: 'Open the café — OPEN sign, bell, customers; hand off to practice',
    scene: scene({}, [], { door: { sign: 'CLOSED', open: false }, willa: true }),
    beats: [
      wait(700),
      set({ door: { sign: 'OPEN', open: false, glow: true } }, 1100, 'bellSqueak'),
      set({ door: { sign: 'OPEN', open: true, glow: false }, queue: ['nibbles', 'bolt', 'tutu'] }, 900, 'doorCreak'),
      set({ customer: { id: 'nibbles', expression: 'idle', arriving: true }, queue: ['bolt', 'tutu'] }, 2500, 'footstep'),
      set({ door: { sign: 'OPEN', open: false } }, 500),
      say('ls-s53', [], { tone: 'happy' }),
    ],
    then: 'open',
  },
];

function card(id: string, n: string, d: string): ChoiceCard {
  return { id, n, d, state: 'idle', mini: null };
}

/** Index of a state by id (S24A, S51A included). */
export const stepIndex = (id: string) => LESSON_STEPS.findIndex((s) => s.id === id);

// ---- S52: Willa's seven knowledge cards ----------------------------------------------------------

const mini = (id: string, den: number, u: number, c: string, extra: Partial<VesselW> = {}) => ({ ...vessel(den, layer(u, c), { size: 'xs', ...extra }), id });

export const RECALL_CARDS: readonly RecallCard[] = [
  {
    id: 'C1',
    title: 'Fractions',
    rule: 'Top: filled parts. Bottom: equal parts in one whole.',
    line: 'ls-c1',
    vessels: [mini('v', 4, 1, POTION.purple)],
    equation: eq([f('1', '4')]),
    cues: [
      { word: 'numerator', hl: ['0n'], vessels: { v: { outline: [0, 1] } } },
      { word: 'denominator', hl: ['0d'], vessels: { v: { outline: null, allParts: true } } },
    ],
  },
  {
    id: 'C2',
    title: 'Like & unlike',
    rule: 'Like: same denominator. Unlike: different.',
    line: 'ls-c2',
    vessels: [mini('a', 11, 3, POTION.purple), mini('b', 11, 5, POTION.green), mini('c', 6, 2, POTION.teal), mini('d', 12, 2, POTION.pink)],
    equation: eq([f('3', '11'), o('&'), f('5', '11'), o('|'), f('2', '6'), o('&'), f('2', '12')]),
    cues: [
      { word: 'Like', hl: ['0d', '2d'], vessels: { a: { glow: true }, b: { glow: true } } },
      { word: 'Unlike', hl: ['4d', '6d'], vessels: { a: { glow: false }, b: { glow: false }, c: { glow: true }, d: { glow: true } } },
    ],
  },
  {
    id: 'C3',
    title: 'Addition',
    rule: 'Add the numerators. Keep the denominator.',
    line: 'ls-c3',
    vessels: [mini('r', 11, 10, POTION.orange)],
    equation: eq([f('3', '11'), o('+'), f('5', '11'), o('+'), f('2', '11'), o('='), f('10', '11', 'result')]),
    cues: [
      { word: 'numerators', hl: ['0n', '2n', '4n', '6n'] },
      { word: 'denominator.', hl: ['0d', '2d', '4d', '6d'], vessels: { r: { allParts: true } } },
    ],
  },
  {
    id: 'C4',
    title: 'More than one whole',
    rule: 'Extra potion fills another jug.',
    line: 'ls-c4',
    vessels: [mini('a', 9, 9, POTION.green), mini('b', 9, 4, POTION.green)],
    equation: eq([f('13', '9', 'result'), o('='), f('9', '9'), o('+'), f('4', '9')]),
    cues: [
      { word: 'greater', hl: ['0'], vessels: { a: { whole: true } } },
      { word: 'another', hl: ['4'], vessels: { a: { whole: false }, b: { glow: true } } },
    ],
  },
  {
    id: 'C5',
    title: 'Subtraction',
    rule: 'Subtract the numerators. Keep the denominator.',
    line: 'ls-c5',
    line2: 'ls-c5b',
    vessels: [mini('s', 11, 6, POTION.orange, { startMark: 10, target: 6 }), mini('x', 11, 4, POTION.orange)],
    equation: eq([f('10', '11'), o('−'), f('4', '11'), o('='), f('6', '11', 'result')]),
    cues: [
      { word: 'Subtract', hl: ['0n', '2n', '4n'] },
      { word: 'remove.', hl: ['2'], vessels: { x: { glow: true } } },
      { word: 'higher', line: 'line2', hl: ['0'], vessels: { x: { glow: false }, s: { glow: true } } },
    ],
  },
  {
    id: 'C6',
    title: 'Equivalent fractions',
    rule: 'Different numbers, same amount.',
    line: 'ls-c6',
    vessels: [mini('a', 4, 1, POTION.teal), mini('b', 8, 2, POTION.teal), mini('c', 12, 3, POTION.teal)],
    equation: eq([f('1', '4'), o('='), f('2', '8'), o('='), f('3', '12')]),
    cues: [
      { word: 'different', hl: ['0', '2', '4'] },
      { word: 'same', hl: [], vessels: { a: { glow: true }, b: { glow: true }, c: { glow: true } } },
    ],
  },
  {
    id: 'C7',
    title: 'Lowest terms',
    rule: 'Divide both by the highest common factor.',
    line: 'ls-c7',
    vessels: [mini('a', 10, 8, POTION.sky), mini('b', 5, 4, POTION.sky)],
    equation: eq([f('8', '10'), o('='), f('8 ÷ 2', '10 ÷ 2'), o('='), f('4', '5', 'result')]),
    cues: [
      { word: 'highest', hl: ['2n', '2d'] },
      { word: 'simplify.', hl: ['4'], vessels: { b: { glow: true } } },
    ],
  },
];

/** Every line id the lesson can say (voice-over catalogue and tests). */
export function lessonLineIds(): string[] {
  const ids = new Set<string>();
  const addQ = (q: Question) => {
    ids.add(q.ok);
    if (q.explicit) ids.add(q.explicit);
    q.rules.forEach((r) => ids.add(r.line));
    if (q.kind === 'cards' && q.each) ids.add(q.each);
    if (q.kind === 'choice' && q.okBy) Object.values(q.okBy).forEach((l) => ids.add(l));
    q.okBeats?.forEach(addBeat);
  };
  const addBeat = (beat: Beat) => {
    if (beat.b === 'say') ids.add(beat.line);
    if (beat.b === 'ask') addQ(beat.q);
  };
  LESSON_STEPS.forEach((s) => s.beats.forEach(addBeat));
  RECALL_CARDS.forEach((c) => {
    ids.add(c.line);
    if (c.line2) ids.add(c.line2);
  });
  return [...ids];
}
