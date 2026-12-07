/**
 * The lesson's beat runner: plays one step's beats in order and owns nothing visual. Every beat
 * waits for what it shows to finish — a voice line for its clip (or a reading time without
 * voice), a pour for its animation, a button for the learner — so phases never overlap. Waiting
 * goes through a pausable clock (pause menu, hidden tab) and an AbortSignal (skip, dev jump,
 * leaving the lesson), so stale beats can never change the scene.
 */
import type { SfxName } from '../audio/AudioEngine';
import type { Expression, Motion } from '../components/CharacterSprite';
import { judgeChoice, judgeEntry, judgePick, isLikePair } from './check';
import { applyPatch, movePotion, splitVessel } from './scene';
import type { Beat, CardQuestion, ChoiceQuestion, Cue, EntryQuestion, PickQuestion, Question, Scene, ScenePatch } from './types';

export class AbortedError extends Error {
  constructor() {
    super('aborted');
    this.name = 'AbortedError';
  }
}

export const isAborted = (e: unknown) => e instanceof AbortedError;

interface Timer {
  remaining: number;
  started: number;
  id: number | null;
  fire: () => void;
}

/**
 * Timers that stop while the lesson is paused and carry on with the time they had left. `speed`
 * > 1 only for automated tests (`?dev=1&lessonSpeed=…`).
 */
export class PausableClock {
  private paused = false;
  private readonly timers = new Set<Timer>();
  constructor(private readonly speed = 1) {}

  wait(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new AbortedError());
        return;
      }
      const timer: Timer = { remaining: Math.max(0, ms) / this.speed, started: 0, id: null, fire: () => undefined };
      const onAbort = () => {
        if (timer.id !== null) window.clearTimeout(timer.id);
        this.timers.delete(timer);
        reject(new AbortedError());
      };
      timer.fire = () => {
        this.timers.delete(timer);
        signal.removeEventListener('abort', onAbort);
        resolve();
      };
      signal.addEventListener('abort', onAbort, { once: true });
      this.timers.add(timer);
      if (!this.paused) this.arm(timer);
    });
  }

  private arm(timer: Timer) {
    timer.started = performance.now();
    timer.id = window.setTimeout(timer.fire, timer.remaining);
  }

  setPaused(paused: boolean) {
    if (paused === this.paused) return;
    this.paused = paused;
    for (const timer of this.timers) {
      if (paused) {
        if (timer.id !== null) window.clearTimeout(timer.id);
        timer.id = null;
        timer.remaining = Math.max(0, timer.remaining - (performance.now() - timer.started));
      } else {
        this.arm(timer);
      }
    }
  }

  get isPaused() {
    return this.paused;
  }
}

/** What the learner did with the current control. */
export type Submission =
  | { readonly kind: 'entry'; readonly n: string; readonly d: string }
  | { readonly kind: 'choice'; readonly id: string }
  | { readonly kind: 'card'; readonly id: string }
  | { readonly kind: 'pick'; readonly value: number | null }
  | { readonly kind: 'sort'; readonly card: string; readonly tray: 'like' | 'unlike' };

/** Animation lengths (ms). Reduced motion shortens these (not the reading pauses). */
export const TIMING = {
  enter: 600,
  materialise: 650,
  cast: 700,
  /** A pour: the jug lifts over the other one and tips (the level moves as the potion lands), then
   *  tips back and floats home (lesson/ui/JugPour). */
  pourLift: 900,
  pourReturn: 640,
  splitSection: 340,
  splitTail: 600,
  leave: 450,
} as const;

/** How long a pour takes: longer for more parts, inside 0.9–1.5 s. */
export const pourMs = (parts: number) => Math.min(1500, 900 + 70 * parts);

/** The lesson's side of the screen: everything the runner may change or wait for. */
export interface Kit {
  readonly signal: AbortSignal;
  scene(): Scene;
  setScene(scene: Scene): void;
  /** Animation time (shortened with reduced motion). */
  anim(ms: number): Promise<void>;
  /** Reading / speech time (never shortened). */
  read(ms: number): Promise<void>;
  /** Show the line in Willa's bubble, speak it, run its cues; resolves after it and a reading pause. */
  say(line: string, opts?: { tone?: 'normal' | 'happy'; cues?: readonly Cue[]; pause?: number }): Promise<void>;
  /** One main button; resolves when pressed. */
  action(label: string, icon?: string): Promise<void>;
  /** The next answer from the active control (input is unlocked while waiting). */
  answer(question: Question): Promise<Submission>;
  /** The active question is over: remove its control. */
  endQuestion(): void;
  sfx(name: SfxName): void;
  willa(expression: Expression, motion?: Motion): void;
  /** The pour picture: `from` lifts over `to` and pours `units` parts over `ms` (after the lift). */
  stream(from: string, to: string, color: string, ms: number, units: number): void;
  /** Card face changes for the knowledge cards (S52). */
  recall(): Promise<void>;
  /** How the last answer went (shown with an icon and words, not colour alone). */
  feedback(kind: 'ok' | 'partial' | 'retry' | 'neutral'): void;
}

function check(signal: AbortSignal) {
  if (signal.aborted) throw new AbortedError();
}

function patch(kit: Kit, p: ScenePatch | undefined) {
  if (p) kit.setScene(applyPatch(kit.scene(), p));
}

/** Pour, with the stream, sound and settle, keeping both vessels exact. */
async function pour(kit: Kit, from: string, to: string, u: number) {
  const before = kit.scene();
  const { scene, color } = movePotion(before, from, to, u);
  const ms = pourMs(u);
  kit.stream(from, to, color, ms, u);
  await kit.anim(TIMING.pourLift);
  // The first potion lands as the lift ends: both levels move while it flows.
  kit.sfx('pourStream');
  kit.setScene(scene);
  await kit.anim(ms);
  kit.sfx('splash');
  await kit.anim(TIMING.pourReturn);
}

async function askQuestion(kit: Kit, q: Question) {
  let misses = 0;
  let lastHint: string | null = null;
  for (;;) {
    const sub = await kit.answer(q);
    check(kit.signal);
    const verdict = judge(q, sub, kit);
    if (verdict.ok && !verdict.partial) {
      kit.feedback('ok');
      kit.sfx('success');
      kit.willa('happy');
      patch(kit, q.okPatch);
      for (const beat of q.okBeats ?? []) await playBeat(kit, beat);
      const choiceId = sub.kind === 'choice' ? sub.id : null;
      const okLine = q.kind === 'choice' && choiceId && q.okBy?.[choiceId] ? q.okBy[choiceId]! : q.ok;
      await kit.say(okLine, { tone: 'happy', cues: q.okCues });
      kit.endQuestion();
      kit.willa('idle');
      return;
    }
    if (verdict.ok && verdict.partial) {
      // One right card of several, or one pair sorted: keep it and carry on.
      kit.feedback('partial');
      kit.sfx('twinkle');
      if (verdict.line) await kit.say(verdict.line, { tone: 'happy', pause: 150 });
      continue;
    }
    kit.feedback(verdict.counted ? 'retry' : 'neutral');
    if (verdict.counted) {
      misses += 1;
      kit.sfx('undo');
    }
    const targeted = verdict.line ?? q.rules[q.rules.length - 1]?.line ?? 'ls-inc';
    // From the second miss the worked hint helps — but a different slip still gets its own hint
    // first (a right top number with a wrong bottom one hears about the bottom one).
    const general = q.rules.find((r) => r.when === 'else')?.line;
    const useExplicit = misses >= 2 && Boolean(q.explicit) && verdict.counted && (targeted === lastHint || targeted === general);
    if (misses >= 2) patch(kit, q.assist);
    const hint = useExplicit ? q.explicit! : targeted;
    if (verdict.counted) lastHint = targeted;
    await kit.say(hint, { pause: 150 });
  }
}

interface Judged {
  readonly ok: boolean;
  readonly partial?: boolean;
  readonly counted: boolean;
  readonly line: string | null;
}

function judge(q: Question, sub: Submission, kit: Kit): Judged {
  switch (q.kind) {
    case 'entry':
      return sub.kind === 'entry' ? judgeEntry(q as EntryQuestion, sub.n, sub.d) : { ok: false, counted: false, line: null };
    case 'pick':
      return sub.kind === 'pick' ? judgePick((q as PickQuestion).expect, sub.value, q.rules) : { ok: false, counted: false, line: null };
    case 'choice': {
      const c = q as ChoiceQuestion;
      return sub.kind === 'choice' ? judgeChoice(c.correct === null ? null : [c.correct], sub.id, q.rules) : { ok: false, counted: false, line: null };
    }
    case 'cards': {
      const c = q as CardQuestion;
      if (sub.kind !== 'card') return { ok: false, counted: false, line: null };
      const scene = kit.scene();
      const cards = scene.cards ?? [];
      const v = judgeChoice(c.correct, sub.id, q.rules);
      const nextCards = cards.map((card) => (card.id === sub.id ? { ...card, state: v.ok ? ('right' as const) : ('wrong' as const), mini: miniFor(card.n, card.d) } : card));
      kit.setScene({ ...scene, cards: nextCards });
      if (!v.ok) return v;
      const done = c.correct.every((id) => nextCards.find((card) => card.id === id)?.state === 'right');
      return done ? { ok: true, counted: true, line: null } : { ok: true, partial: true, counted: true, line: c.each ?? null };
    }
    case 'sort': {
      if (sub.kind !== 'sort') return { ok: false, counted: false, line: null };
      const scene = kit.scene();
      const cards = scene.sort ?? [];
      const card = cards.find((c) => c.id === sub.card);
      if (!card || card.placed) return { ok: false, counted: false, line: null };
      const right = (isLikePair(card.a, card.b) ? 'like' : 'unlike') === sub.tray;
      if (!right) return { ok: false, counted: true, line: q.rules[0]?.line ?? null };
      const next = cards.map((c) => (c.id === card.id ? { ...c, placed: sub.tray } : c));
      kit.setScene({ ...scene, sort: next });
      return next.every((c) => c.placed) ? { ok: true, counted: true, line: null } : { ok: true, partial: true, counted: true, line: null };
    }
  }
}

function miniFor(n: string, d: string | null | undefined) {
  const den = Number(d);
  const u = Number(n);
  return Number.isInteger(den) && den > 0 && Number.isInteger(u) ? { den, u, c: '#A88BF2' } : null;
}

/** Play one beat to its end. */
export async function playBeat(kit: Kit, beat: Beat): Promise<void> {
  check(kit.signal);
  switch (beat.b) {
    case 'say':
      if (beat.willa) kit.willa(beat.willa);
      await kit.say(beat.line, { tone: beat.tone, cues: beat.cues, pause: beat.pause });
      return;
    case 'set':
      patch(kit, beat.patch);
      if (beat.sfx) kit.sfx(beat.sfx);
      if (beat.ms) await kit.anim(beat.ms);
      return;
    case 'wait':
      await kit.anim(beat.ms);
      return;
    case 'act':
      // (The tap itself already twinkles: components/MagicFx.)
      await kit.action(beat.label, beat.icon);
      return;
    case 'cast':
      kit.willa('idle', 'pay');
      kit.sfx(beat.sfx ?? 'magicBurst');
      await kit.anim(TIMING.cast);
      kit.willa('idle', 'idle');
      return;
    case 'move':
      await pour(kit, beat.from, beat.to, beat.u);
      return;
    case 'split': {
      const before = kit.scene().items[beat.id];
      const oldDen = before?.kind === 'vessel' ? before.den : beat.den;
      kit.setScene(splitVessel(kit.scene(), beat.id, beat.den));
      kit.sfx('sparkle');
      // Marks draw in one old section at a time (bottom → top), or merge away together.
      const sections = beat.den > oldDen ? oldDen : 1;
      await kit.anim(sections * TIMING.splitSection + TIMING.splitTail);
      return;
    }
    case 'willa':
      kit.willa(beat.expression, beat.motion);
      if (beat.ms) await kit.anim(beat.ms);
      return;
    case 'sfx':
      kit.sfx(beat.name);
      return;
    case 'ask':
      await askQuestion(kit, beat.q);
      return;
    case 'recall':
      await kit.recall();
      return;
  }
}

export async function playBeats(kit: Kit, beats: readonly Beat[]): Promise<void> {
  for (const beat of beats) await playBeat(kit, beat);
}

/**
 * Replays a step's scene changes without the learner, voice or timing — the unit tests use it to
 * prove every pour conserves potion and every question's scene matches its answer. Questions
 * count as answered right (their okPatch and okBeats apply).
 */
export function simulateBeats(start: Scene, beats: readonly Beat[], onBeat?: (scene: Scene, beat: Beat) => void): Scene {
  let scene = start;
  const run = (list: readonly Beat[]) => {
    for (const beat of list) {
      if (beat.b === 'set') scene = applyPatch(scene, beat.patch);
      else if (beat.b === 'move') scene = movePotion(scene, beat.from, beat.to, beat.u).scene;
      else if (beat.b === 'split') scene = splitVessel(scene, beat.id, beat.den);
      else if (beat.b === 'say') for (const c of beat.cues ?? []) scene = applyPatch(scene, c.patch);
      else if (beat.b === 'ask') {
        if (beat.q.okPatch) scene = applyPatch(scene, beat.q.okPatch);
        run(beat.q.okBeats ?? []);
        for (const c of beat.q.okCues ?? []) scene = applyPatch(scene, c.patch);
      }
      onBeat?.(scene, beat);
    }
  };
  run(beats);
  return scene;
}
