# Willa's workshop lesson (S3–S53)

The interactive fractions lesson that runs **after the intro and before the tutorial**:
title → intro → workshop lesson → seven knowledge cards → "Open Potion Café" → tutorial → orders.
Source of truth: `Willa_Claude_Code_Prompt.md` and `Willa_Lesson_Design_References.pdf` (layout and
choreography only — all art is the game's own or painted for the lesson with Figma AI).

## Where things live

| What | File |
| --- | --- |
| Every state: starting scene, beats, questions, hints, recall cards | `src/content/lessonSteps.ts` |
| Willa's words, captions and button labels | `src/content/lesson.ts` (voiced through `src/content/voice.ts`) |
| Data model (scene, vessel, beat, question types) | `src/lesson/types.ts` |
| Exact fraction maths (integers only, gcd, lowest terms) | `src/lesson/fraction.ts` |
| Judging answers (form vs value, targeted hint rules, neutral cases) | `src/lesson/check.ts` |
| Beat runner (pausable clock, VO gating, hint escalation, pour timing) | `src/lesson/runner.ts`, `src/lesson/scene.ts` |
| Voice cue → word index | `src/lesson/cues.ts` |
| The scene (layout, input, HUD, S52 recall, S53 café) | `src/scenes/LessonScene.tsx`, `src/styles/lesson.css` |
| Measuring jug, plates and answer slots, board, keypad, choices, swipe deck, the live pour (`JugPour`), the balanced layout (`useBalancedLayout`), the glide between states (`useGlideOnStep`), recall deck, top bar | `src/lesson/ui/*` |
| Reducer: `lesson` phase, `LESSON_STEP`, `LESSON_FINISHED`; save fields | `src/game/reducer.ts`, `src/game/state.ts`, `src/game/save.ts` |

To change words or numbers, edit `src/content/` only; then `npm run assets:voice` rebuilds any
changed clip (`tests/unit/voice.test.ts` fails if a clip and its words disagree).

## How a state runs

- Each state is a complete starting **scene** plus an ordered list of **beats** (say, set, pour,
  move, split, merge, ask, …). A dev jump, a replayed intro or a reload rebuilds the scene exactly.
- Beats are deterministic and gated: a line waits for its voice clip (or a reading time when voice
  is off) and a reading pause; an animation waits for its own duration on a **pausable clock**
  (pause menu, hidden tab, portrait notice and the top bar's pause button all stop it and the voice).
- A question never auto-advances. **Check** judges; a blank or a zero denominator gets neutral
  guidance and does not count as a miss. A miss gets the targeted line in the narration box and a
  "Try again" chip above the controls (text and icon, not colour alone); the answer stays in its
  slots and the next digit typed replaces it. From the second miss Willa adds help on the jugs
  (numbered parts, the part lines lighting up, the parts to count glowing; in S48 and S50 the factor
  lists with the highest common factor picked out). A different mistake keeps
  getting its own targeted hint; the worked hint comes only when the same mistake (or a general
  one) repeats. A correct answer gets "Correct!" and
  **Next**. There are no tick or cross marks anywhere: right and wrong show through the words,
  the thing's own glow (green / pink; a wrong card also shakes) and Willa's line.
- Answers are judged by value *and* form: an equivalent amount in the wrong form is acknowledged
  ("same amount, but…"; when lowest terms were asked for and the answer can still be simplified,
  Willa says so), lowest terms requires gcd = 1. Any legal answer that meets the request is
  right — no answer lists.
- Jugs hold integer stacks of equal parts; a pour moves whole parts, so volume is conserved
  (`tests/unit/lessonSteps.test.ts` replays every state and checks this at a common unit of 27720).
- Only the reducer advances the game: the scene dispatches `LESSON_STEP` after each state and
  `LESSON_FINISHED` exactly once (Open Potion Café). The lesson never touches coins, orders, misses
  or settings.
- **There is no skip**: the lesson is the game's teaching. Only the rotate notice (a phone held
  upright) offers a way on. Because every new game starts from the intro, every new game also
  runs the whole lesson.

## Screen layout

The lesson is about the maths, not the characters, so the screen has three fixed regions that
never overlap (`src/styles/lesson.css`):

- **Top bar:** pause, sound and Hear it again on the left, and the **narration box** beside
  them: Willa's words, one sentence at a time, word by word with her voice. It has room for two
  lines (the longest sentence is 91 characters) and is centred on the screen; on a narrow phone a
  sentence that would need a third line uses the free space on the right instead, so the box never
  reaches down over the maths (`LessonHud`, measured for every sentence by `.scratch/narr-fit.mjs`).
- **Maths:** the title plaque or the customer's order tag, the equation board and the
  measuring jugs standing on the counter, with their labels on the counter front. A jug is the
  game's own painted glass measuring jug (`ui/jug-glass`), drawn in front of its potion so the
  glass, spout and brass base read as real. The parts are measured from the front lip of its
  curved floor, so every part is the same height on screen; light-edged lines across the inside
  mark the equal parts, and the potion carries the game's glitter. One whole fills it exactly.
- **Balanced layout:** the maths and the control column are centred on the stage as one group,
  a set gap apart (`useBalancedLayout`, written as `--mx` / `--cx` and eased with `translate`),
  so one jug and a keypad never leave a third of the screen empty. It counts the jugs with the
  stepper and target tag beside them, the board and the side panel; it starts the group right of
  the customer's order scroll where they share height, and packs the columns a gap apart when the
  screen is short of room. A board with nothing written yet keeps its place but isn't drawn.
- **Pours:** a pour is computed live from the jugs on screen (`JugPour`). The jug (or bottle)
  lifts over the other one and tips about its lip, as far as its fill needs (a full jug barely
  tips, a nearly empty one tips almost flat); inside, the potion stays level with the floor and
  keeps its exact amount; the stream falls under gravity onto the other jug's surface as it rises,
  with a splash; then the jug tips back and floats home. If the tipped jug would reach the
  narration box, the pour point drops a little and the lift flattens. Its clock stops with pause.
- **Highlights glow themselves:** a highlighted part of a jug lights its own part lines and its
  potion shines brighter; a whole jug's glass and potion glow; a board term, a factor rune, the
  active answer slot, the next recall slot's number and the café door (S53) give off their own
  light (a static `drop-shadow` following their shape). Nothing is boxed, ringed or outlined, and
  nothing gets a pale fill. Keyboard focus rings stay (they are not highlights).
- **Between states:** what the next state doesn't keep fades out and the new parts fade in; a jug
  that stays (or only becomes smaller, S19 → S20) glides and scales into its new place
  (`useGlideOnStep`, transform only, off with reduced motion) instead of jumping or blinking out.
  Where only some jugs in a row carry a word tag (S33), the others keep its room so the plates line
  up.
- **Answer blanks:** typed answers go into blanks inside the fraction itself: a cream well with a
  dashed outline and a faint "?"; the one taking the next digit glows with a blinking cursor.
- **Controls (right):** one column for everything the learner presses: the keypad, the choice
  buttons or number runes (the painted round toy buttons: teal for numbers, plum for factors), Check for the level picker, the action button (Fill, Mix, Remove…), with
  the feedback chip above them. Next sits in the corner below the column.
- **S6's naming tags** ("numerator", "denominator") stand clear of the big card, a gap from its
  edge, each with a pointed tail aimed at its own number.
- **Pill buttons** (Next, Check, Fill / Mix / Remove, the word choices, Collect, Open Potion Café)
  are the game's painted pills: two painted end caps and a stretched middle. Size them only with
  `--btn-h` (it sets the height, the cap width and the side padding together), never `min-height`,
  `height` or side `padding`, or a dark seam opens between each cap and the middle on large
  screens. `lesson.spec.ts` checks it at the device's size and at 1920×1080.

**Willa** appears only where the story needs her: S3 (the failed brew) and S53. **Customers** appear only in S53. Bolt's and Tutu's orders
(S24A, S32–S33) are shown as order tags. On short (phone) screens the board starts under the top
bar, jugs under a board are a little shorter, and answer slots are compact while their tap areas
stay at least 48 px.

## Storyboard coverage

| Ch. | States | Interaction |
| --- | --- | --- |
| 1 Fractions | S3 failed brew · S4 equal parts · S5 fill one part · S6 numerator / denominator · **S7** type 3/8 | keypad |
| 2 Like & unlike | **S8** same/different? · S9 like · **S10** yes/no · S11 unlike · **S12** sort pairs | choice, swipe into holders (← / → or L / U keys on the card) |
| 3 Adding | S13–S14 combine · **S15** ?/11 · S16 equation · S17 rule · **S18** predict 2/8 + 3/8 · S19–S20 three addends · **S21** 1/12 + 2/12 + 4/12 | keypad, level picker |
| 4 Beyond one whole | **S22** will it fit? · S23 13/9 in two jugs · **S24** cards 7/5 · **S24A** Bolt's 7/8 order | choice, cards, keypad |
| 5 Subtracting | S25–S26 remove four parts · **S27** ?/11 · S28 equation · S29 rule · **S30** predict 7/8 − 4/8 · **S31** 8/9 − 3/9 | keypad, level picker |
| 6 Missing amount | **S32** Tutu needs 6/11 · S33 reach the target · **S34** 11/12 − ?/12 = 5/12 | keypad |
| 7 Equivalent | S35–S36 split into eighths · **S37** 2/8 · S38 compare · S39 twelfths · **S40** 3/12 · S41 ×2, ×3 · **S42** tap both = 1/3 | keypad, cards |
| 8 Lowest terms | S43 smaller terms · S44 factors · S45 HCF · S46 ÷2 merge · S47 lowest terms · **S48** HCF 2/3/6 · S49 6/12 = 1/2 · **S50** 9/12 · **S51** 7/10 − 3/10 then simplify · S51A 2/8 + 4/8 = 3/4 | runes, keypad |
| 9 Recall & open | S52 seven knowledge cards (C1 Fractions, C2 Like & unlike, C3 Addition, C4 More than one whole, C5 Subtraction, C6 Equivalent fractions, C7 Lowest terms) · S53 open the café | Collect, Open Potion Café |

**Bold** = the learner answers. Every state is reachable from `?dev=1` → Dev → Lesson.

**S12** is a swipe deck between two painted card holders, Unlike (rose) on the left and Like
(teal) on the right, each with its name on a parchment ribbon across the top: one pair of fractions
at a time on a portrait card, swiped right for like (same bottom number) or left for unlike. There
are no buttons and a tap does nothing; keyboard players press → / ← (or L / U) on the focused card.
Until the learner first touches the card, a see-through **ghost** of it glides into the Like holder,
then into the Unlike holder, to show the move (after that it only returns after a long pause on a
card; it is not shown with reduced motion). While the card is dragged a stamp shows the way it
leans and that holder lights up. A swiped card **flies into its holder** and opens out into a small
landscape tile; the tiles stack straight down the velvet, so each holder shows its whole
**collection** and every pair stays readable. Each holder is only as tall as the pairs it will
hold (half the deck, rounded up: two here), so once sorted it is full rather than mostly empty
velvet; its painted ribbon and frame bottom keep their shape and only the plain velvet between is
shorter. In a pair the "&" sits level with the fraction bars (card, ghost and tile alike). A wrong swipe flies in and springs back out while
Willa gives the hint. The counter is hidden on this screen, and the holders and deck are sized from
the free height between the top bar and the bottom row (Next), spread evenly across the width.
There is no on-screen "Swipe" chip and no "Yes!" / "Try again" chip here (the chip is still read
out to screen readers): the flight and Willa's line are the feedback.
**S52**: seven knowledge cards, one at a time, and a **collection shelf** of seven card slots on
the counter front. Per card: materialise 600 ms → title → visual → voiced explanation with cues →
reading pause → **Collect** (in the control column) → the card flies into its slot on the shelf
820 ms → next card. Collected cards stay on the shelf (number and title; the number only on a
phone), the next card's slot glows, and with all seven the whole shelf glows. No character on this
screen.
**S53**: the café returns (Willa, customers), the OPEN sign and door glow, the bell rings,
customers come in, then **Open Potion Café** hands off to the tutorial (once).

## Platform

- Captions in the narration box (centred over the stage) with word-by-word reveal; the lesson's
  key words are set in a strong colour by kind, extra bold, with nothing behind or under them —
  fractions, ideas and terms (numerator, denominator, equivalent, simplify, like / unlike
  fractions, lowest terms, common factor…), add, take away, actions, potions — every colour checked
  for ≥ 4.5:1 contrast on each box tone in
  `tests/unit/contrast.test.ts`. Top bar: pause, mute (aria-pressed), replay line.
- Reduced motion: timed beats run at ~⅓ length, CSS animations (shakes, flights, pops, the swipe
  flight and its ghost hint) finish at once and there is no flying pour: the levels just change, so
  the change is still seen.
- Every control is a real `<button>` ≥ 48 px (the picker's thin level bands also have ±
  steppers and arrow keys); keyboard: digits, Backspace, ↑/↓ between slots, Enter to check;
  ← / → (or L / U) to sort. The S12 swipe has a keyboard alternative but, by design, no tap
  alternative; every other drag has both.
- 16:9 stage inside the café world on laptop, tablet and landscape phone; a phone held upright
  gets a rotate notice (with Skip lesson) and the lesson pauses.
- Save: `lessonDone` and `lessonStep` (optional; older saves that had reached the tutorial or an
  order count as past the lesson).

## Assets

- **New painted art (Figma AI, through `design/art/pipeline/process-art.mjs`, listed in
  `public/assets/art/manifest.json`):** the swipe's card holders with their name
  ribbon on top `ui/lesson-holder-unlike` / `ui/lesson-holder-like` (67:2; the well and ribbon
  insets are in `.lswipe__well` / `.lswipe__plate`), its portrait card `ui/lesson-card` (65:3) and
  the landscape tile a filed pair becomes `ui/lesson-tile` (66:2).
- **Reused:** the café world, Willa's and customers' pose sheets and rig, the painted board,
  plaque, tag, card faces, toy buttons (teal keys, rose delete, gold Check; the round teal and
  plum buttons for the runes and the jug's ± stepper), the lesson card behind the fraction plates
  and answer cards, potion texture,
  portion bottles, props (`scoop-popped`, `sneeze-puff`), sparkle / magic-burst effects and all
  existing sound effects, and the game's glass measuring jug `ui/jug-glass` with its glitter —
  the lesson's vessel (calibrated in `Vessel.tsx` and `.lv__liquid-box`).
- **New voice:** the lesson's lines in Willa's voice (Kokoro `af_heart`, `ls-*.m4a`, built with
  `npm run assets:voice`, timings in `public/assets/audio/vo/manifest.json`).
