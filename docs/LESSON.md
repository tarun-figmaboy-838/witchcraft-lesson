# Willa's workshop lesson (S3–S53)

The interactive fractions lesson that runs **after the intro and before the tutorial**:
title → intro → workshop lesson → seven knowledge cards → "Open Potion Café" → tutorial → orders.
Source of truth: `Willa_Claude_Code_Prompt.md` and `Willa_Lesson_Design_References.pdf` (layout and
choreography only — all art is the game's own).

## Where things live

| What | File |
| --- | --- |
| Every state: starting scene, beats, questions, hints, recall cards | `src/content/lessonSteps.ts` |
| Willa's words, captions, button labels, chapter names | `src/content/lesson.ts` (voiced through `src/content/voice.ts`) |
| Data model (scene, vessel, beat, question types) | `src/lesson/types.ts` |
| Exact fraction maths (integers only, gcd, lowest terms) | `src/lesson/fraction.ts` |
| Judging answers (form vs value, targeted hint rules, neutral cases) | `src/lesson/check.ts` |
| Beat runner (pausable clock, VO gating, hint escalation, pour timing) | `src/lesson/runner.ts`, `src/lesson/scene.ts` |
| Voice cue → word index | `src/lesson/cues.ts` |
| The scene (layout, input, HUD, S52 recall, S53 café) | `src/scenes/LessonScene.tsx`, `src/styles/lesson.css` |
| Calibrated vessels, plates, board, keypad, choices, sort, stream, recall deck | `src/lesson/ui/*.tsx` |
| Reducer: `lesson` phase, `LESSON_STEP`, `LESSON_FINISHED`; save fields | `src/game/reducer.ts`, `src/game/state.ts`, `src/game/save.ts` |

To change words or numbers, edit `src/content/` only; then `npm run assets:voice` rebuilds any
changed clip (`tests/unit/voice.test.ts` fails if a clip and its words disagree).

## How a state runs

- Each state is a complete starting **scene** plus an ordered list of **beats** (say, set, pour,
  move, split, merge, ask, …). A dev jump, a replayed intro or a reload rebuilds the scene exactly.
- Beats are deterministic and gated: a line waits for its voice clip (or a reading time when voice
  is off) and a reading pause; an animation waits for its own duration on a **pausable clock**
  (pause menu, hidden tab, portrait notice and the HUD's pause button all stop it and the voice).
- A question never auto-advances. **Check** judges; a blank or a zero denominator gets neutral
  guidance and does not count as a miss. A miss gets the targeted line in the same bubble with a
  "Try again" chip (text and icon, not colour alone); from the second miss Willa adds help on the
  vessels (numbered parts, highlighted marks) and says the worked hint. A correct answer gets
  "Correct!" and **Next**.
- Answers are judged by value *and* form: an equivalent amount in the wrong form is acknowledged
  ("same amount, but…"), lowest terms requires gcd = 1. Any legal answer that meets the request is
  right — no answer lists.
- Vessels hold integer stacks of equal parts; a pour moves whole parts, so volume is conserved
  (`tests/unit/lessonSteps.test.ts` replays every state and checks this at a common unit of 27720).
- Only the reducer advances the game: the scene dispatches `LESSON_STEP` after each state and
  `LESSON_FINISHED` exactly once (Open Potion Café, or Skip lesson). The lesson never touches
  coins, orders, misses or settings.

## Storyboard coverage

| Ch. | States | Interaction |
| --- | --- | --- |
| 1 Fractions | S3 failed brew · S4 equal parts · S5 fill one part · S6 numerator / denominator · **S7** type 3/8 | keypad |
| 2 Like & unlike | **S8** same/different? · S9 like · **S10** yes/no · S11 unlike · **S12** sort pairs | choice, sort (drag, tap-then-tray, L/U keys) |
| 3 Adding | S13–S14 combine · **S15** ?/11 · S16 equation · S17 rule · **S18** predict 2/8 + 3/8 · S19–S20 three addends · **S21** 1/12 + 2/12 + 4/12 | keypad, level picker |
| 4 Beyond one whole | **S22** will it fit? · S23 13/9 in two tubes · **S24** cards 7/5 · **S24A** Bolt's 7/8 order | choice, cards, keypad |
| 5 Subtracting | S25–S26 remove four parts · **S27** ?/11 · S28 equation · S29 rule · **S30** predict 7/8 − 4/8 · **S31** 8/9 − 3/9 | keypad, level picker |
| 6 Missing amount | **S32** Tutu needs 6/11 · S33 reach the target · **S34** 11/12 − ?/12 = 5/12 | keypad |
| 7 Equivalent | S35–S36 split into eighths · **S37** 2/8 · S38 compare · S39 twelfths · **S40** 3/12 · S41 ×2, ×3 · **S42** tap both = 1/3 | keypad, cards |
| 8 Lowest terms | S43 smaller terms · S44 factors · S45 HCF · S46 ÷2 merge · S47 lowest terms · **S48** HCF 2/3/6 · S49 6/12 = 1/2 · **S50** 9/12 · **S51** 7/10 − 3/10 then simplify · S51A 2/8 + 4/8 = 3/4 | runes, keypad |
| 9 Recall & open | S52 seven knowledge cards (C1 Fractions, C2 Like & unlike, C3 Addition, C4 More than one whole, C5 Subtraction, C6 Equivalent fractions, C7 Lowest terms) · S53 open the café | Collect, Open Potion Café |

**Bold** = the learner answers. Every state is reachable from `?dev=1` → Dev → Lesson.

**S52**: Willa's own sprite rises behind each card (head and hat only); per card: materialise
600 ms → Willa rises 500 ms → title → visual → voiced explanation with cues → reading pause →
**Collect** → Willa lowers 500 ms → card flies to the spellbook 850 ms → counter +1 → next card.
After C7 the spellbook closes at 7/7 and Willa is happy.
**S53**: the café returns (jug, Willa, customers), the OPEN sign and door glow, the bell rings,
customers come in, then **Open Potion Café** hands off to the tutorial (once).

## Platform

- Captions in Willa's bubble with word-by-word reveal; HUD: pause, mute (aria-pressed), replay
  line, nine chapter pips with the chapter name, Skip lesson.
- Reduced motion: timed beats run at ~⅓ length, CSS animations (shakes, flights, pops) finish at
  once and the magic stream's droplets are hidden; the liquid still moves so the change is seen.
- Every control is a real `<button>` ≥ 48 px (the picker's thin level bands also have ±
  steppers and arrow keys); keyboard: digits, Backspace, ↑/↓ between boxes, Enter to check; L/U
  to sort; tap alternatives to every drag.
- 16:9 stage inside the café world on laptop, tablet and landscape phone; a phone held upright
  gets a rotate notice (with Skip lesson) and the lesson pauses.
- Save: `lessonDone` and `lessonStep` (optional; older saves that had reached the tutorial or an
  order count as past the lesson).

## Assets

- **Reused:** the café world, Willa's and customers' pose sheets and rig, the painted board,
  plaque, tag, card faces, potion texture and jug glass (`ui/jug-glass` calibration), portion
  bottles, props (`scoop-popped`, `sneeze-puff`), sparkle / magic-burst effects and all existing
  sound effects.
- **New art: none.** The spellbook is built from the painted plaque and card faces, not a painted
  book.
- **New voice:** the lesson's lines in Willa's voice (Kokoro `af_heart`, `ls-*.m4a`, built with
  `npm run assets:voice`, timings in `public/assets/audio/vo/manifest.json`).
