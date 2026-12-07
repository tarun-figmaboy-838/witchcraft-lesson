/**
 * The workshop lesson's data model. Each storyboard state (S3–S53, S24A, S51A) is a LessonStep: a
 * complete starting scene (so a dev jump, a replayed intro or a return restores it exactly) and an
 * ordered list of beats the runner plays — say a line, change the scene, wait for a button, pour,
 * ask a question. Scenes hold integers only: a vessel's potion is a stack of whole parts.
 */
import type { SfxName } from '../audio/AudioEngine';
import type { RigMotion } from '../components/rig';

/** Willa's and the customers' painted poses the lesson uses (same names as CharacterSprite's). */
export type Expression = 'idle' | 'talk' | 'happy' | 'oops';
type Motion = RigMotion;
import type { CustomerId } from '../game/types';

/** A number shown in a fraction: digits, '?' or a word; null = blank; '#n' / '#d' = answer box. */
export type Part = string | null;

export interface FracLabel {
  readonly n: Part;
  readonly d: Part;
  /** Which number is highlighted (synced with Willa's words). */
  readonly hl?: 'n' | 'd' | 'nd' | null;
  readonly tone?: 'good' | 'muted' | null;
}

/** One coloured portion in a vessel, in whole parts (bottom → top). */
export interface Layer {
  readonly u: number;
  readonly c: string;
}

export type VesselSize = 'lg' | 'md' | 'sm' | 'xs';

export interface VesselW {
  readonly kind: 'vessel';
  /** Equal parts in one whole (the vessel always holds exactly one whole). */
  readonly den: number;
  readonly layers: readonly Layer[];
  readonly label?: FracLabel | null;
  /** Small word above the label: "Start", "Remaining", "Removed"… */
  readonly tag?: string | null;
  readonly hidden?: boolean;
  /** Emptied original, kept faintly so its label still shows what it gave. */
  readonly ghost?: boolean;
  /** "One whole" outline around the calibrated cup. */
  readonly whole?: boolean;
  /** Division marks: hidden, drawing in bottom → top, or shown. */
  readonly divs?: 'hidden' | 'reveal' | 'shown';
  /** Gold outline around parts [from, to). */
  readonly outline?: readonly [number, number] | null;
  readonly outlineTone?: 'gold' | 'remove';
  /** Every equal part outlined (the denominator cue). */
  readonly allParts?: boolean;
  /** Part numbers written in each part (help after repeated difficulty). */
  readonly count?: boolean;
  /** Gold target line at this many parts. */
  readonly target?: number | null;
  readonly targetLabel?: string | null;
  /** Faint dashed line where the potion started. */
  readonly startMark?: number | null;
  /** Every layer recoloured into this one potion colour (a blend). */
  readonly blend?: string | null;
  /** The learner picks a level on this vessel. */
  readonly pick?: boolean;
  readonly size?: VesselSize;
  /** Highlight the whole liquid (linking an equation term to it). */
  readonly glow?: boolean;
}

export interface BottleW {
  readonly kind: 'bottle';
  readonly color: string;
  readonly hidden?: boolean;
}

export interface OpW {
  readonly kind: 'op';
  readonly v: string;
  readonly hidden?: boolean;
}

/** A big stand-alone fraction (S6) with optional word notes beside each number. */
export interface FracW {
  readonly kind: 'frac';
  readonly label: FracLabel;
  readonly notes?: { readonly n?: string | null; readonly d?: string | null };
  readonly hidden?: boolean;
}

/** The failed brew from the intro: the knotted scoop and its puff. */
export interface PropW {
  readonly kind: 'prop';
  readonly name: 'scoop';
  readonly hidden?: boolean;
  readonly aside?: boolean;
}

export type Widget = VesselW | BottleW | OpW | FracW | PropW;

/** An equation term: a fraction, an operator, or a fraction whose numbers are expressions. */
export type Term =
  | { readonly t: 'f'; readonly n: Part; readonly d: Part; readonly tone?: 'result' | null }
  | { readonly t: 'o'; readonly v: string };

export interface Equation {
  readonly terms: readonly Term[];
  /** Terms revealed so far (left → right). */
  readonly shown: number;
  /** Highlights: "2" (whole term), "2n" / "2d" (one number of term 2). */
  readonly hl?: readonly string[];
  /** Small badges over terms, e.g. { 2: '×2' }. */
  readonly badges?: Readonly<Record<number, string>>;
}

export interface FactorGroup {
  readonly label: string;
  readonly items: readonly number[];
  readonly shown: number;
  readonly hl?: readonly number[];
  readonly gold?: number | null;
}

export interface FactorPanel {
  readonly groups: readonly FactorGroup[];
  readonly note?: string | null;
}

/** A neutral answer card (S24, S42) or rune (S48). */
export interface ChoiceCard {
  readonly id: string;
  readonly n: string;
  readonly d?: string | null;
  readonly state?: 'idle' | 'right' | 'wrong';
  /** A small vessel shown on the card once it has been tapped (value made visible). */
  readonly mini?: { readonly den: number; readonly u: number; readonly c: string } | null;
}

export interface SortCard {
  readonly id: string;
  readonly a: readonly [number, number];
  readonly b: readonly [number, number];
  readonly placed?: 'like' | 'unlike' | null;
}

export interface OrderTicket {
  readonly who: CustomerId;
  readonly name: string;
  readonly n: number;
  readonly d: number;
}

/** A Willa knowledge card's face (S52). */
export interface RecallCard {
  readonly id: string;
  readonly title: string;
  readonly rule: string;
  readonly line: string;
  /** Extra short line said after the main one (C5). */
  readonly line2?: string;
  readonly vessels: readonly (VesselW & { readonly id: string })[];
  readonly equation: Equation;
  /** Highlights applied as Willa says a word: equation highlights and vessel changes. */
  readonly cues: readonly RecallCue[];
}

export interface RecallCue {
  readonly word: string;
  readonly line?: 'line' | 'line2';
  readonly hl?: readonly string[];
  readonly vessels?: Readonly<Record<string, Partial<VesselW>>>;
}

export interface Scene {
  /** Widgets by id; `row` lists the ones on the counter, left → right. */
  readonly items: Readonly<Record<string, Widget>>;
  readonly row: readonly string[];
  /** Equation board above the vessels. */
  readonly board?: Equation | null;
  /** Concept name revealed on a plaque ("Like fractions"). */
  readonly title?: string | null;
  readonly factors?: FactorPanel | null;
  /** Answer cards beside the vessels (tap to answer). */
  readonly cards?: readonly ChoiceCard[] | null;
  /** Like / Unlike sorting (S12). */
  readonly sort?: readonly SortCard[] | null;
  readonly order?: OrderTicket | null;
  readonly customer?: { readonly id: CustomerId; readonly expression: Expression; readonly arriving?: boolean } | null;
  /** Gold line linking two vessels' levels or two denominators (ids). */
  readonly link?: { readonly kind: 'level' | 'den'; readonly ids: readonly string[]; readonly at?: number } | null;
  /** Background softened (recall cards). */
  readonly dim?: boolean;
  readonly door?: { readonly sign: 'OPEN' | 'CLOSED'; readonly open: boolean; readonly glow?: boolean };
  readonly queue?: readonly CustomerId[];
  /**
   * Willa stands behind the counter. Only for story moments (S3, S53): everywhere else the screen
   * belongs to the maths and her words show in the narration box.
   */
  readonly willa?: boolean;
}

/** Partial scene: widgets merge field by field, everything else replaces. */
export interface ScenePatch {
  readonly items?: Readonly<Record<string, Partial<Widget> | Widget>>;
  readonly row?: readonly string[];
  readonly board?: Partial<Equation> | Equation | null;
  readonly title?: string | null;
  readonly factors?: FactorPanel | null;
  readonly cards?: readonly ChoiceCard[] | null;
  readonly sort?: readonly SortCard[] | null;
  readonly order?: OrderTicket | null;
  readonly customer?: Scene['customer'];
  readonly link?: Scene['link'];
  readonly dim?: boolean;
  readonly door?: Scene['door'];
  readonly queue?: readonly CustomerId[];
  readonly willa?: boolean;
}

/** A highlight timed to a word of the line Willa is saying. */
export interface Cue {
  /** The word (or "a/b" fraction) in the line's text where the change happens. */
  readonly word: string;
  /** Which occurrence of the word (default 0). */
  readonly nth?: number;
  readonly patch: ScenePatch;
}

/** How an answer is judged: the first matching rule's line is Willa's hint. */
export type Matcher =
  | 'numWrong'
  | 'denWrong'
  | 'bothWrong'
  | 'equivalent'
  | 'reducible'
  | { readonly is: readonly [number, number] }
  | { readonly n: number }
  | { readonly pick: number }
  | { readonly choice: string }
  | 'else';

export interface Rule {
  readonly when: Matcher;
  readonly line: string;
}

interface QuestionBase {
  /** Willa's line when it is right. */
  readonly ok: string;
  readonly rules: readonly Rule[];
  /** More explicit guidance from the second miss on. */
  readonly explicit?: string;
  /** Scene help from the second miss on (e.g. numbered parts). */
  readonly assist?: ScenePatch;
  /** Applied as soon as the answer is right (before Willa's line). */
  readonly okPatch?: ScenePatch;
  /** Played after a right answer, before Willa's line (e.g. the real pour that confirms it). */
  readonly okBeats?: readonly Beat[];
  readonly okCues?: readonly Cue[];
}

/** Type a fraction (or just its numerator) with the keypad. */
export interface EntryQuestion extends QuestionBase {
  readonly kind: 'entry';
  readonly fields: readonly ('n' | 'd')[];
  readonly expect: readonly [number, number];
  /** 'exact': this numerator and denominator; 'lowest': this value in lowest terms. */
  readonly form: 'exact' | 'lowest';
}

/** Tap one of the buttons under the counter (Same / Different, Yes / No, runes). */
export interface ChoiceQuestion extends QuestionBase {
  readonly kind: 'choice';
  readonly options: readonly { readonly id: string; readonly label: string }[];
  /** null: every choice is welcome (a prediction). */
  readonly correct: string | null;
  /** A different reply per choice (predictions). */
  readonly okBy?: Readonly<Record<string, string>>;
  /** Shown big as round runes (numbers) instead of word buttons. */
  readonly runes?: boolean;
}

/** Tap answer cards beside the vessels (scene.cards); one or several are right. */
export interface CardQuestion extends QuestionBase {
  readonly kind: 'cards';
  readonly correct: readonly string[];
  /** Said for each right card before the last one. */
  readonly each?: string;
}

/** Choose a level on a vessel, then Check. */
export interface PickQuestion extends QuestionBase {
  readonly kind: 'pick';
  readonly vessel: string;
  readonly expect: number;
}

/** Sort pairs into Like / Unlike trays. */
export interface SortQuestion extends QuestionBase {
  readonly kind: 'sort';
}

export type Question = EntryQuestion | ChoiceQuestion | CardQuestion | PickQuestion | SortQuestion;

export type Beat =
  /** Willa says a line (bubble + voice), highlights follow her words; waits for the voice and a reading pause. */
  | { readonly b: 'say'; readonly line: string; readonly tone?: 'normal' | 'happy'; readonly cues?: readonly Cue[]; readonly willa?: Expression; readonly pause?: number }
  /** Change the scene, then let the change play out for `ms`. */
  | { readonly b: 'set'; readonly patch: ScenePatch; readonly ms?: number; readonly sfx?: SfxName }
  | { readonly b: 'wait'; readonly ms: number }
  /** The one main button (Let's learn, Fill, Mix, Remove…): waits for the press. */
  | { readonly b: 'act'; readonly label: string; readonly icon?: 'drop' | 'plus' | 'minus' | 'play' | 'check' }
  /** Willa's wand gesture. */
  | { readonly b: 'cast'; readonly sfx?: SfxName }
  /** Pour whole parts from one vessel (or a bottle) into another; nothing is created or lost. */
  | { readonly b: 'move'; readonly from: string; readonly to: string; readonly u: number }
  /** Re-divide a vessel into `den` equal parts; the potion's height stays exactly the same. */
  | { readonly b: 'split'; readonly id: string; readonly den: number }
  | { readonly b: 'willa'; readonly expression: Expression; readonly motion?: Motion; readonly ms?: number }
  | { readonly b: 'sfx'; readonly name: SfxName }
  | { readonly b: 'ask'; readonly q: Question }
  /** The seven knowledge cards (S52). */
  | { readonly b: 'recall' };

export interface LessonStep {
  /** Storyboard state id (S3…S53, S24A, S51A). */
  readonly id: string;
  /** 1–9 (S53 belongs to chapter 9). */
  readonly chapter: number;
  /** What the state shows (QA checklist). */
  readonly title: string;
  readonly scene: Scene;
  readonly beats: readonly Beat[];
  /** After the beats: a Next button (default), straight on, or the café handoff. */
  readonly then?: 'next' | 'auto' | 'open';
}
