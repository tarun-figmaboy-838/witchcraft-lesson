/**
 * Willa's workshop lesson (between the intro and the tutorial): one continuous scene in the café,
 * driven state by state from src/content/lessonSteps.ts by the beat runner (src/lesson/runner.ts).
 *
 * This component is the runner's Kit: it owns what is on screen (the lesson scene, Willa's bubble,
 * the one active control) and the waiting — voice lines end when the clip ends (or after a
 * reading time without voice), animations on a pausable clock, buttons and answers on the
 * learner. Each state runs under its own AbortController, so a skip, a dev jump or leaving the
 * lesson stops it cleanly (timers, voice, pending input). The reducer only stores which state the
 * learner is on (LESSON_STEP) and when the lesson is over (LESSON_FINISHED); answers are judged by
 * src/lesson/check.ts and never touch coins or orders.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../audio/AudioEngine';
import type { SfxName } from '../audio/AudioEngine';
import { lineSeconds, preloadLines, speakLine, wordTimes } from '../audio/vo';
import { DEV_MODE } from '../app/DevJump';
import { SpeechBubble } from '../components/GameUi';
import { Icon } from '../components/Icon';
import { magicBurst, sparkleBurst } from '../components/MagicFx';
import type { Expression, Motion } from '../components/CharacterSprite';
import { LESSON_LABELS, LESSON_TERMS, lessonLine } from '../content/lesson';
import { LESSON_STEPS, RECALL_CARDS } from '../content/lessonSteps';
import { useGame } from '../game/GameContext';
import type { CustomerId } from '../game/types';
import { AbortedError, PausableClock, TIMING, isAborted, playBeats } from '../lesson/runner';
import type { Kit, Submission } from '../lesson/runner';
import { findCueWord, lineWords } from '../lesson/cues';
import { applyPatch, unitsOf } from '../lesson/scene';
import type { Beat, Cue, Question, RecallCue, Scene, VesselW, Widget } from '../lesson/types';
import { Board } from '../lesson/ui/Board';
import { AnswerCards, ChoiceButtons, FactorRunes } from '../lesson/ui/Choices';
import { SwipeSort } from '../lesson/ui/SwipeSort';
import type { EntryView } from '../lesson/ui/FracPlate';
import { Keypad } from '../lesson/ui/Keypad';
import { LessonHud } from '../lesson/ui/LessonHud';
import { JugPour } from '../lesson/ui/JugPour';
import type { PourSpec } from '../lesson/ui/JugPour';
import { RECALL_FLY_MS, RecallDeck } from '../lesson/ui/RecallDeck';
import type { RecallView } from '../lesson/ui/RecallDeck';
import { Vessel, lineY } from '../lesson/ui/Vessel';
import { useBalancedLayout } from '../lesson/ui/useBalancedLayout';
import { useGlideOnStep } from '../lesson/ui/useGlideOnStep';
import { BigFracWidget, BottleWidget, LinkLine, OpWidget, OrderTag, ScoopWidget, TitlePlaque } from '../lesson/ui/Widgets';
import { CafeWorld } from './world/CafeWorld';
import '../styles/lesson.css';

/** Automated tests only (`?dev=1&lessonSpeed=20`): faster clock, no voice. */
const SPEED = (() => {
  if (!DEV_MODE || typeof window === 'undefined') return 1;
  const v = Number(new URLSearchParams(window.location.search).get('lessonSpeed'));
  return Number.isFinite(v) && v >= 1 ? Math.min(v, 200) : 1;
})();

const LAST = LESSON_STEPS.length - 1;

const ACTION_ICON: Record<string, 'play' | 'drop' | 'plus' | 'minus' | 'check'> = { play: 'play', drop: 'drop', plus: 'plus', minus: 'minus', check: 'check' };

// ---- small helpers ------------------------------------------------------------------------------

function waitFor<T>(signal: AbortSignal, arm: (resolve: (value: T) => void) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(new AbortedError());
      return;
    }
    const onAbort = () => reject(new AbortedError());
    signal.addEventListener('abort', onAbort, { once: true });
    arm((value) => {
      signal.removeEventListener('abort', onAbort);
      resolve(value);
    });
  });
}

const raceAbort = <T,>(p: Promise<T>, signal: AbortSignal) => waitFor<T>(signal, (resolve) => void p.then(resolve, () => resolve(undefined as T)));

/** Same widget across two states (kept on screen) or a new one (old fades out, new comes in). */
function widgetSig(w: Widget | undefined): string {
  if (!w) return '';
  switch (w.kind) {
    case 'vessel':
      // Not its size: the same potion in a smaller jug stays and glides (useGlideOnStep).
      return `v${w.den}:${unitsOf(w)}:${w.layers.map((l) => l.c).join(',')}`;
    case 'bottle':
      return `b${w.color}`;
    case 'op':
      return `o${w.v}`;
    case 'frac':
      return 'f';
    case 'prop':
      return `p${w.name}`;
  }
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

interface LineView {
  readonly id: string;
  readonly text: string;
  readonly seq: number;
  readonly tone: 'normal' | 'happy';
}

interface EntryState {
  readonly n: string;
  readonly d: string;
  readonly active: 'n' | 'd';
  readonly wrong: number;
  /** Boxes still showing a checked, wrong answer: the next digit typed there replaces it. */
  readonly stale: readonly ('n' | 'd')[];
}

const EMPTY_ENTRY: EntryState = { n: '', d: '', active: 'n', wrong: 0, stale: [] };

interface Leaving {
  readonly ids: ReadonlySet<string>;
  readonly parts: ReadonlySet<'board' | 'factors' | 'title' | 'order' | 'cards' | 'sort' | 'link'>;
}

const NO_LEAVING: Leaving = { ids: new Set(), parts: new Set() };

/** Where the answer boxes of an entry question are: the board, or one vessel's label. */
function entryHost(scene: Scene): 'board' | string | null {
  if (scene.board?.terms.some((t) => t.t === 'f' && (t.n === '#n' || t.d === '#d'))) return 'board';
  for (const [id, w] of Object.entries(scene.items)) {
    if (w.kind === 'vessel' && w.label && (w.label.n === '#n' || w.label.d === '#d')) return id;
  }
  return null;
}

// ---- the scene ----------------------------------------------------------------------------------

export default function LessonScene() {
  const { state, dispatch } = useGame();
  const stepIndex = Math.max(0, Math.min(LAST, state.lessonStep));
  const step = LESSON_STEPS[stepIndex]!;
  const { reducedMotion, sound, voice, captions } = state.settings;

  // Pausing: the pause menu, a hidden tab, or a phone held upright (rotate notice).
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const [portrait, setPortrait] = useState(false);
  const paused = state.overlay !== 'none' || hidden || portrait;

  const clock = useMemo(() => new PausableClock(SPEED), []);
  const live = useRef({ reducedMotion, voiceOn: sound && voice && SPEED === 1, stepIndex });
  live.current = { reducedMotion, voiceOn: sound && voice && SPEED === 1, stepIndex };

  // What is on screen.
  const [scene, setSceneState] = useState<Scene>(step.scene);
  const sceneRef = useRef<Scene>(step.scene);
  const gens = useRef<Record<string, number>>({});
  const [line, setLine] = useState<LineView | null>(null);
  const lineSeq = useRef(0);
  const lastLine = useRef<string | null>(null);
  const [action, setAction] = useState<{ readonly label: string; readonly icon?: string; readonly kind: 'act' | 'next' | 'open' } | null>(null);
  const actionResolve = useRef<(() => void) | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [inputOn, setInputOn] = useState(false);
  const answerResolve = useRef<((s: Submission) => void) | null>(null);
  const [entry, setEntry] = useState<EntryState>(EMPTY_ENTRY);
  const [pickValue, setPickValue] = useState<number | null>(null);
  const [willa, setWilla] = useState<{ readonly expression: Expression; readonly motion?: Motion }>({ expression: 'idle' });
  const [willaAway, setWillaAway] = useState(false);
  const [stream, setStream] = useState<PourSpec | null>(null);
  const [levelMs, setLevelMs] = useState(900);
  const [feedback, setFeedback] = useState<{ readonly kind: 'ok' | 'partial' | 'retry'; readonly seq: number } | null>(null);
  const [leaving, setLeaving] = useState<Leaving>(NO_LEAVING);
  const [recall, setRecall] = useState<RecallView | null>(null);
  const collectResolve = useRef<(() => void) | null>(null);
  const [leaver, setLeaver] = useState<{ readonly key: string; readonly id: CustomerId } | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  // The maths and the controls, centred on the stage as one group.
  useBalancedLayout(worldRef);
  // Jugs that stay into the next state glide to their new place (captured at each state change).
  const captureGlide = useGlideOnStep(worldRef, scene, !reducedMotion);
  const captureGlideRef = useRef(captureGlide);
  captureGlideRef.current = captureGlide;

  const setScene = useCallback((next: Scene) => {
    sceneRef.current = next;
    setSceneState(next);
  }, []);

  // ---- pause: menu, tab, orientation ------------------------------------------------------------
  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    const mq = window.matchMedia('(orientation: portrait) and (max-aspect-ratio: 9/10)');
    const onMq = () => setPortrait(mq.matches);
    onMq();
    mq.addEventListener('change', onMq);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      mq.removeEventListener('change', onMq);
    };
  }, []);
  useEffect(() => {
    clock.setPaused(paused);
    if (paused) audio.pause();
    else audio.resume();
  }, [paused, clock]);
  useEffect(
    () => () => {
      audio.resume();
      audio.stopVoice();
    },
    [],
  );

  // ---- voice lines --------------------------------------------------------------------------------

  /** Say a line: bubble, voice, highlights on their words; resolves after it and a reading pause. */
  const speak = useCallback(
    async (signal: AbortSignal, id: string, cues: readonly { readonly word: string; readonly nth?: number; readonly apply: () => void }[], opts: { tone?: 'normal' | 'happy'; pause?: number } = {}) => {
      const text = lessonLine(id);
      lastLine.current = id;
      lineSeq.current += 1;
      setLine({ id, text, seq: lineSeq.current, tone: opts.tone ?? 'normal' });
      const voiceOn = live.current.voiceOn;
      const seconds = lineSeconds(id, text, voiceOn);
      let spoken: Promise<boolean> = Promise.resolve(false);
      if (voiceOn) {
        let settled = false;
        spoken = speakLine(id).finally(() => {
          settled = true;
        });
        // Highlights follow the voice from when it actually starts (≤ 1.6 s to load).
        const t0 = performance.now();
        while (!settled && audio.speaker !== 'willa' && performance.now() - t0 < 1600) {
          await clock.wait(40, signal);
        }
      }
      const words = lineWords(text);
      const times = voiceOn && audio.speaker === 'willa' ? wordTimes(id, text, true) : null;
      const timed = cues
        .map((c) => {
          const i = findCueWord(words, c.word, c.nth ?? 0);
          const at = i < 0 ? seconds : (times?.[i] ?? (seconds * i) / Math.max(1, words.length));
          if (i < 0 && DEV_MODE) console.warn(`lesson cue "${c.word}" not found in ${id}`);
          return { at, apply: c.apply };
        })
        .sort((a, b) => a.at - b.at);
      const cueRun = (async () => {
        let done = 0;
        for (const c of timed) {
          const wait = c.at * 1000 - done;
          if (wait > 0) await clock.wait(wait, signal);
          done = Math.max(done, c.at * 1000);
          c.apply();
        }
      })();
      await Promise.all([cueRun, clock.wait(seconds * 1000, signal), raceAbort(spoken, signal)]);
      await clock.wait(opts.pause ?? Math.min(1000, 600 + 20 * words.length), signal);
    },
    [clock],
  );

  // ---- the runner's kit ---------------------------------------------------------------------------

  const makeKit = useCallback(
    (signal: AbortSignal): Kit => {
      const anim = (ms: number) => clock.wait(live.current.reducedMotion ? Math.round(ms * 0.35) : ms, signal);
      /** Where a spell sparkles from: Willa's wand when she is on stage, else above the maths. */
      const willaPoint = () => {
        const el = sceneRef.current.willa ? worldRef.current?.closest('.world')?.querySelector('.willa:not(.is-away)') : null;
        const r = el?.getBoundingClientRect();
        if (r && r.width > 0) return { x: r.left + r.width * 0.3, y: r.top + r.height * 0.42 };
        const box = worldRef.current?.querySelector('.lmath')?.getBoundingClientRect();
        return box && box.width > 0 ? { x: box.left + box.width / 2, y: box.top + box.height * 0.2 } : null;
      };
      return {
        signal,
        scene: () => sceneRef.current,
        setScene,
        anim,
        read: (ms) => clock.wait(ms, signal),
        say: (id, opts = {}) =>
          speak(
            signal,
            id,
            (opts.cues ?? []).map((c: Cue) => ({ word: c.word, nth: c.nth, apply: () => setScene(applyPatch(sceneRef.current, c.patch)) })),
            { tone: opts.tone, pause: opts.pause },
          ),
        action: async (label, icon) => {
          setAction({ label, icon, kind: 'act' });
          await waitFor<void>(signal, (resolve) => {
            actionResolve.current = resolve;
          });
          setAction(null);
        },
        answer: async (q) => {
          setQuestion(q);
          setInputOn(true);
          const sub = await waitFor<Submission>(signal, (resolve) => {
            answerResolve.current = resolve;
          });
          setInputOn(false);
          return sub;
        },
        endQuestion: () => {
          setQuestion(null);
          setInputOn(false);
          setEntry(EMPTY_ENTRY);
          setPickValue(null);
          setFeedback(null);
        },
        sfx: (name: SfxName) => {
          if (name === 'magicBurst') {
            const p = willaPoint();
            if (p) magicBurst(p.x, p.y);
            else audio.play(name);
            return;
          }
          if (name === 'sparkle' || name === 'success') {
            const box = worldRef.current?.querySelector('.lmath')?.getBoundingClientRect();
            if (box && box.width > 0) sparkleBurst(box.left + box.width / 2, box.top + box.height * 0.45);
          }
          audio.play(name);
        },
        willa: (expression, motion) => setWilla({ expression, motion }),
        stream: (from, to, color, ms, units) => {
          const reduced = live.current.reducedMotion;
          const real = reduced ? Math.round(ms * 0.35) : ms;
          setLevelMs(real);
          // Reduced motion: the levels just change (no flying jug).
          if (reduced) return;
          setStream({ seq: performance.now(), from, to, color, units, lift: TIMING.pourLift / SPEED, flow: real / SPEED, back: TIMING.pourReturn / SPEED });
        },
        feedback: (kind) => {
          if (kind === 'neutral') {
            setFeedback(null);
            return;
          }
          setFeedback({ kind, seq: performance.now() });
          if (kind === 'retry') setEntry((e) => ({ ...e, wrong: e.wrong + 1, stale: ['n', 'd'], active: 'n' }));
        },
        recall: async () => {
          // No character here: only the cards and the collection shelf they fly into.
          setWillaAway(true);
          setRecall({ index: 0, phase: 'done', collected: 0, hl: [], vessels: {}, closed: false });
          await anim(500);
          for (let i = 0; i < RECALL_CARDS.length; i += 1) {
            const card = RECALL_CARDS[i]!;
            const to = (phase: RecallView['phase']) => setRecall((v) => (v ? { ...v, index: i, phase } : v));
            setRecall((v) => (v ? { ...v, index: i, phase: 'materialise', hl: [], vessels: {} } : v));
            audio.play('sparkle');
            await anim(600);
            to('title');
            await anim(550);
            to('visual');
            await anim(600);
            to('explain');
            const cueFor = (c: RecallCue) => ({
              word: c.word,
              apply: () => setRecall((v) => (v ? { ...v, hl: c.hl ?? v.hl, vessels: { ...v.vessels, ...Object.fromEntries(Object.entries(c.vessels ?? {}).map(([k, p]) => [k, { ...(v.vessels[k] ?? {}), ...p }])) } } : v)),
            });
            await speak(signal, card.line, card.cues.filter((c) => (c.line ?? 'line') === 'line').map(cueFor));
            if (card.line2) await speak(signal, card.line2, card.cues.filter((c) => c.line === 'line2').map(cueFor));
            to('ready');
            await waitFor<void>(signal, (resolve) => {
              collectResolve.current = resolve;
            });
            to('collect');
            audio.play('twinkle');
            await anim(RECALL_FLY_MS);
            // Counted once, after the card has landed.
            setRecall((v) => (v ? { ...v, phase: 'done', collected: i + 1 } : v));
            await anim(300);
          }
          setRecall((v) => (v ? { ...v, phase: 'done', closed: true } : v));
          audio.play('success');
          await anim(700);
          setWillaAway(false);
          setWilla({ expression: 'happy' });
          await anim(600);
        },
      };
    },
    [clock, setScene, speak],
  );

  // ---- running one state ----------------------------------------------------------------------------

  useLayoutEffect(() => {
    const ctrl = new AbortController();
    const signal = ctrl.signal;
    const s = LESSON_STEPS[stepIndex]!;
    // Same widgets as the last state stay put; changed ones are new (fade out / in).
    const before = sceneRef.current;
    for (const id of Object.keys(s.scene.items)) {
      if (widgetSig(before.items[id]) !== widgetSig(s.scene.items[id])) gens.current[id] = (gens.current[id] ?? 0) + 1;
    }
    if (before.customer && before.customer.id !== s.scene.customer?.id) setLeaver({ key: `leave-${before.customer.id}-${stepIndex}`, id: before.customer.id });
    captureGlideRef.current();
    setScene(s.scene);
    setLeaving(NO_LEAVING);
    setAction(null);
    setQuestion(null);
    setInputOn(false);
    setEntry(EMPTY_ENTRY);
    setPickValue(null);
    setFeedback(null);
    setStream(null);
    setRecall(null);
    setWillaAway(false);
    setWilla({ expression: 'idle' });
    actionResolve.current = null;
    answerResolve.current = null;
    collectResolve.current = null;
    // Warm the voice for this state and the next.
    const ids = (beats: readonly Beat[]) => beats.flatMap((b) => (b.b === 'say' ? [b.line] : b.b === 'ask' ? [b.q.ok, ...b.q.rules.map((r) => r.line)] : []));
    preloadLines([...ids(s.beats), ...ids(LESSON_STEPS[stepIndex + 1]?.beats ?? []), ...(s.id === 'S52' ? RECALL_CARDS.map((c) => c.line) : [])]);

    const kit = makeKit(signal);
    const run = async () => {
      // No chapter pop-up between chapters: each state simply opens on its scene.
      await kit.anim(TIMING.enter);
      await playBeats(kit, s.beats);
      const then = s.then ?? 'next';
      if (then === 'open') {
        setAction({ label: LESSON_LABELS.open, icon: 'play', kind: 'open' });
        await waitFor<void>(signal, (resolve) => {
          actionResolve.current = resolve;
        });
        audio.stopVoice();
        dispatch({ type: 'LESSON_FINISHED' });
        return;
      }
      if (then === 'next') {
        setAction({ label: LESSON_LABELS.next, icon: 'play', kind: 'next' });
        await waitFor<void>(signal, (resolve) => {
          actionResolve.current = resolve;
        });
        setAction(null);
      } else {
        await clock.wait(350, signal);
      }
      // Fade out what the next state does not keep, then move on.
      const next = LESSON_STEPS[stepIndex + 1];
      if (!next) return;
      const cur = sceneRef.current;
      const ids = new Set(Object.keys(cur.items).filter((id) => widgetSig(cur.items[id]) !== widgetSig(next.scene.items[id])));
      const parts = new Set<'board' | 'factors' | 'title' | 'order' | 'cards' | 'sort' | 'link'>();
      if (cur.board && !sameJson(cur.board.terms, next.scene.board?.terms)) parts.add('board');
      if (cur.factors && !sameJson(cur.factors, next.scene.factors)) parts.add('factors');
      if (cur.title && cur.title !== next.scene.title) parts.add('title');
      if (cur.order && !sameJson(cur.order, next.scene.order)) parts.add('order');
      if (cur.cards) parts.add('cards');
      if (cur.sort) parts.add('sort');
      if (cur.link) parts.add('link');
      setLeaving({ ids, parts });
      setLine(null);
      await kit.anim(TIMING.leave);
      dispatch({ type: 'LESSON_STEP', step: stepIndex + 1 });
    };
    run().catch((e: unknown) => {
      if (!isAborted(e)) console.error('lesson step failed', s.id, e);
    });
    return () => {
      ctrl.abort();
      audio.stopVoice();
    };
    // makeKit / speak are stable; a state change is the only reason to restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex]);

  // The customer walking out finishes after a moment.
  useEffect(() => {
    if (!leaver) return undefined;
    const id = window.setTimeout(() => setLeaver(null), 1100);
    return () => window.clearTimeout(id);
  }, [leaver]);

  // ---- learner input ----------------------------------------------------------------------------------

  const submit = useCallback((sub: Submission) => {
    const resolve = answerResolve.current;
    if (!resolve) return; // locked: judging, feedback or a line in progress
    answerResolve.current = null;
    setInputOn(false);
    resolve(sub);
  }, []);

  const press = useCallback(() => {
    const resolve = actionResolve.current;
    if (!resolve) return;
    actionResolve.current = null;
    resolve();
  }, []);

  const collect = useCallback(() => {
    const resolve = collectResolve.current;
    if (!resolve) return;
    collectResolve.current = null;
    resolve();
  }, []);

  const entryQ = question?.kind === 'entry' ? question : null;
  const typeDigit = useCallback(
    (digit: string) => {
      if (!entryQ || !answerResolve.current) return;
      setEntry((e) => {
        const field = entryQ.fields.includes(e.active) ? e.active : entryQ.fields[0]!;
        const wasStale = e.stale.includes(field);
        const cur = wasStale ? '' : e[field];
        const value = cur.length >= 2 ? cur : cur + digit;
        const next: EntryState = { ...e, [field]: value, stale: e.stale.filter((f) => f !== field), active: field };
        // Top box first, then the bottom box (tap the top box again for a second digit).
        const bottomFree = !e.d || e.stale.includes('d');
        if (field === 'n' && cur === '' && entryQ.fields.includes('d') && bottomFree) return { ...next, active: 'd' };
        return next;
      });
    },
    [entryQ],
  );
  const deleteDigit = useCallback(() => {
    if (!entryQ || !answerResolve.current) return;
    setEntry((e) => {
      const field = entryQ.fields.includes(e.active) ? e.active : entryQ.fields[0]!;
      const fresh = e.stale.filter((f) => f !== field);
      if (e[field]) return { ...e, [field]: e[field].slice(0, -1), stale: fresh };
      if (field === 'd' && entryQ.fields.includes('n')) return { ...e, active: 'n', n: e.n.slice(0, -1), stale: e.stale.filter((f) => f !== 'n') };
      return e;
    });
  }, [entryQ]);
  const checkEntry = useCallback(() => {
    if (!entryQ) return;
    submit({ kind: 'entry', n: entry.n, d: entry.d });
  }, [entryQ, entry.n, entry.d, submit]);

  // Keyboard: digits, Backspace, arrows between boxes, Enter to check.
  useEffect(() => {
    if (!entryQ || !inputOn || paused) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        typeDigit(e.key);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        deleteDigit();
      } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && entryQ.fields.length > 1) {
        e.preventDefault();
        setEntry((s) => ({ ...s, active: e.key === 'ArrowUp' ? 'n' : 'd' }));
      } else if (e.key === 'Enter') {
        const el = document.activeElement;
        // Enter on a focused button presses that button (native); elsewhere it checks.
        if (el instanceof HTMLButtonElement && !el.classList.contains('fp__box')) return;
        e.preventDefault();
        checkEntry();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entryQ, inputOn, paused, typeDigit, deleteDigit, checkEntry]);

  const replay = useCallback(() => {
    const id = lastLine.current;
    if (!id) return;
    lineSeq.current += 1;
    setLine({ id, text: lessonLine(id), seq: lineSeq.current, tone: 'normal' });
    if (live.current.voiceOn) void speakLine(id);
  }, []);

  const skip = useCallback(() => {
    audio.stopVoice();
    dispatch({ type: 'LESSON_FINISHED' });
  }, [dispatch]);

  // ---- layout data ----------------------------------------------------------------------------------

  const host = entryQ ? entryHost(scene) : null;
  const entryView: EntryView | null = entryQ
    ? {
        n: entryQ.fields.includes('n') ? entry.n : String(entryQ.expect[0]),
        d: entryQ.fields.includes('d') ? entry.d : String(entryQ.expect[1]),
        active: entryQ.fields.includes(entry.active) ? entry.active : entryQ.fields[0]!,
        enabled: inputOn,
        wrong: entry.wrong,
        onFocus: (field) => entryQ.fields.includes(field) && setEntry((e) => ({ ...e, active: field })),
      }
    : null;
  const pickQ = question?.kind === 'pick' ? question : null;
  const cardsQ = question?.kind === 'cards' ? question : null;
  const choiceQ = question?.kind === 'choice' ? question : null;
  const sortQ = question?.kind === 'sort' ? question : null;
  const reference = (() => {
    if (!cardsQ) return null;
    const right = scene.cards?.find((c) => cardsQ.correct.includes(c.id));
    const n = Number(right?.n);
    const d = Number(right?.d);
    return right && d > 0 && n <= d ? lineY(n, d) : null;
  })();

  const customerSide = Boolean(scene.customer && scene.order);
  const side = scene.factors ? 'factors' : scene.cards ? 'cards' : null;
  const rowIds = scene.row;
  const recallActive = recall !== null;
  const isOpen = step.then === 'open';
  const canReplay = line !== null && (inputOn || action !== null || recall?.phase === 'ready');
  const voiceOnNow = sound && voice && SPEED === 1;
  const showBubble = line !== null && !(captions === false && sound && voice);

  // The level / denominator link line between vessels (S9, S38, S41).
  const [linkRect, setLinkRect] = useState<{ left: number; width: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const world = worldRef.current;
    const link = scene.link;
    if (!world || !link) {
      setLinkRect(null);
      return undefined;
    }
    const measure = () => {
      const w = world.getBoundingClientRect();
      const boxes = link.ids.map((id) => world.querySelector(`[data-id="${id}"] ${link.kind === 'den' ? '.fp' : '.lv__liquid-box'}`)?.getBoundingClientRect()).filter((r): r is DOMRect => Boolean(r));
      if (boxes.length < 2) return setLinkRect(null);
      const left = Math.min(...boxes.map((b) => b.left)) - 12;
      const right = Math.max(...boxes.map((b) => b.right)) + 12;
      const b0 = boxes[0]!;
      const top = link.kind === 'den' ? b0.bottom + 4 : b0.bottom - b0.height * lineY(link.at ?? 0.5, 1);
      setLinkRect({ left: left - w.left, width: right - left, top: top - w.top });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(world);
    const late = window.setTimeout(measure, 700);
    return () => {
      ro.disconnect();
      window.clearTimeout(late);
    };
  }, [scene.link, scene.items]);

  const renderWidget = (id: string) => {
    const w = scene.items[id];
    if (!w) return null;
    const key = `${id}~${gens.current[id] ?? 0}`;
    const cls = `lw${leaving.ids.has(id) ? ' is-leaving' : ''}${stream?.from === id ? ' is-pouring' : ''}`;
    switch (w.kind) {
      case 'vessel':
        return (
          <div key={key} className={`${cls} lw--vessel`} data-glide={key} data-hidden={w.hidden ? 'true' : undefined}>
            <Vessel
              id={id}
              v={w as VesselW}
              levelMs={levelMs}
              entry={host === id ? entryView : null}
              pick={pickQ && pickQ.vessel === id ? { value: pickValue, enabled: inputOn, onPick: setPickValue } : null}
            />
          </div>
        );
      case 'bottle':
        return (
          <div key={key} className={`${cls} lw--bottle`} data-glide={key}>
            <BottleWidget id={id} w={w} />
          </div>
        );
      case 'op':
        return (
          <div key={key} className={`${cls} lw--op`} data-glide={key} data-hidden={w.hidden ? 'true' : undefined}>
            <OpWidget w={w} />
          </div>
        );
      case 'frac':
        return (
          <div key={key} className={`${cls} lw--frac`} data-glide={key}>
            <BigFracWidget id={id} w={w} />
          </div>
        );
      case 'prop':
        return (
          <div key={key} className={`${cls} lw--prop`} data-glide={key}>
            <ScoopWidget w={w} />
          </div>
        );
    }
  };

  const rootClass = [
    'lesson',
    customerSide ? 'has-customer' : '',
    scene.dim || recallActive ? 'is-dim' : '',
    scene.board ? 'has-board' : '',
    scene.title ? 'has-title' : '',
    scene.sort ? 'is-swipe' : '',
    scene.willa && !willaAway ? 'has-willa' : '',
    rowIds.length === 0 ? 'is-board-only' : '',
    scene.order && !customerSide ? 'has-order' : '',
    isOpen ? 'is-open' : '',
    scene.door?.glow ? 'has-door-glow' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClass} data-testid="lesson" data-step={step.id} data-chapter={step.chapter}>
      <main className="stage lesson__stage" aria-label="Willa’s workshop: a fractions lesson">
        <CafeWorld
          customer={scene.customer?.id ?? null}
          customerKey={`lesson-${scene.customer?.id ?? 'none'}`}
          customerExpression={scene.customer?.expression ?? 'idle'}
          customerMotion={scene.customer?.arriving ? 'walk' : scene.customer?.expression === 'happy' ? 'bounce' : 'idle'}
          customerLabel={scene.customer ? `${scene.customer.id} waits at the counter` : ''}
          customerArriving={Boolean(scene.customer?.arriving)}
          leavingCustomer={leaver}
          willaExpression={willa.expression}
          willaMotion={willa.motion}
          willaHidden={willaAway || !scene.willa}
          queue={scene.queue ?? []}
          doorOpen={Boolean(scene.door?.open)}
          doorSign={scene.door?.sign ?? 'CLOSED'}
        >
          <div className="lesson-ui" ref={worldRef}>
            <div className="ldim" aria-hidden="true" />

            {!portrait && (
            <LessonHud
              canReplay={canReplay}
              soundOn={sound}
              onReplay={replay}
              onSound={() => dispatch({ type: 'UPDATE_SETTINGS', settings: { sound: !sound } })}
              onPause={() => dispatch({ type: 'OPEN_OVERLAY', overlay: 'pause' })}
              narration={
                showBubble && line ? (
                  // Willa's words in the narration box (top bar), one sentence at a time, word by word with her voice.
                  <SpeechBubble key={`${line.id}-${line.seq}`} speaker="Willa" speakerId="willa" tone={line.tone} className="bubble--narr" revealSeconds={lineSeconds(line.id, line.text, voiceOnNow)} voiceId={line.id} terms={LESSON_TERMS}>
                    {line.text}
                  </SpeechBubble>
                ) : null
              }
            />
            )}

            {scene.title && (
              <div className={`ltitle-wrap${leaving.parts.has('title') ? ' is-leaving' : ''}`}>
                <TitlePlaque key={scene.title} text={scene.title} />
              </div>
            )}
            {scene.order && (
              <div className={`lorder-wrap${leaving.parts.has('order') ? ' is-leaving' : ''}`}>
                <OrderTag order={scene.order} />
              </div>
            )}

            <div className={`lmath${side ? ` has-side has-${side}` : ''}`}>
              {scene.board && (
                <div className={`lmath__board${leaving.parts.has('board') ? ' is-leaving' : ''}`}>
                  <Board eq={scene.board} entry={host === 'board' ? entryView : null} />
                </div>
              )}
              {rowIds.length > 0 && <div className={`lrow${scene.cards ? ' has-cards' : ''}`}>{rowIds.map(renderWidget)}</div>}
              {scene.factors && (
                <div className={`lmath__side${leaving.parts.has('factors') ? ' is-leaving' : ''}`}>
                  <FactorRunes panel={scene.factors} />
                </div>
              )}
              {scene.cards && (
                <div className={`lmath__side${leaving.parts.has('cards') ? ' is-leaving' : ''}`}>
                  <AnswerCards cards={scene.cards} enabled={Boolean(cardsQ) && inputOn} onTap={(id) => submit({ kind: 'card', id })} reference={reference} />
                </div>
              )}
              {scene.sort && (
                <div className={`lmath__sort${leaving.parts.has('sort') ? ' is-leaving' : ''}`}>
                  <SwipeSort cards={scene.sort} enabled={Boolean(sortQ) && inputOn} reduced={reducedMotion} onSort={(card, tray) => submit({ kind: 'sort', card, tray })} />
                </div>
              )}
            </div>

            <LinkLine rect={leaving.parts.has('link') ? null : linkRect} />
            <JugPour spec={stream} />

            {recall && <RecallDeck cards={RECALL_CARDS} view={recall} onCollect={collect} total={RECALL_CARDS.length} reduced={reducedMotion} />}

            {/* Every control lives in one column at the right, where the maths never goes: the
                answer feedback on top, then the keypad, the choices, Check or the action button;
                Next below it in the corner. The counter front keeps only the labels. */}
            <div className="lcontrols" data-testid="lesson-controls">
              <div className="lcontrols__stack">
                {feedback && question && (
                  <span key={feedback.seq} className={`lfeedback lfeedback--${feedback.kind}`} role="status" data-testid="lesson-feedback" data-kind={feedback.kind}>
                    {/* No tick or cross marks anywhere in the lesson: right and wrong are the words, the glow and Willa's line. */}
                    {feedback.kind === 'retry' ? <><Icon name="undo" size={18} /> Try again</> : feedback.kind === 'partial' ? 'Yes!' : 'Correct!'}
                  </span>
                )}
                {entryQ && <Keypad enabled={inputOn} onDigit={typeDigit} onDelete={deleteDigit} onCheck={checkEntry} />}
                {choiceQ && <ChoiceButtons q={choiceQ} enabled={inputOn} onChoose={(id) => submit({ kind: 'choice', id })} />}
                {pickQ && (
                  <button type="button" className="btn btn--primary lcontrols__check" disabled={!inputOn} onClick={() => submit({ kind: 'pick', value: pickValue })} data-testid="lesson-pick-check">
                    <Icon name="check" /> {LESSON_LABELS.check}
                  </button>
                )}
                {action && action.kind !== 'next' && action.kind !== 'open' && !question && (
                  <button type="button" className="btn btn--primary btn--large lcontrols__action" onClick={press} data-testid="lesson-action">
                    <Icon name={ACTION_ICON[action.icon ?? 'play'] ?? 'play'} /> {action.label}
                  </button>
                )}
              </div>
            </div>
            {action?.kind === 'open' && (
              <div className="lopen">
                <button type="button" className="btn btn--primary btn--large lopen__btn" onClick={press} data-testid="lesson-open">
                  <Icon name={ACTION_ICON[action.icon ?? 'play'] ?? 'play'} /> {action.label}
                </button>
              </div>
            )}
            <div className="lcorner">
              {action?.kind === 'next' && (
                <button type="button" className="btn btn--secondary lcorner__next" onClick={press} data-testid="lesson-next">
                  {action.label} <Icon name="play" />
                </button>
              )}
            </div>


          </div>
        </CafeWorld>
      </main>
      {portrait && (
        <div className="lrotate" role="alert" data-testid="lesson-rotate">
          <span className="lrotate__icon" aria-hidden="true">
            ⟳
          </span>
          <span>Turn your device sideways to keep learning with Willa.</span>
          <button type="button" className="btn btn--quiet" onClick={skip} data-testid="skip-lesson">
            {LESSON_LABELS.skip} <Icon name="skip" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
