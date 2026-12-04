# Willa's workshop lesson

The interactive fractions lesson (storyboard states S3–S53, with bridges S24A and S51A) for
**Willa's Potion Café**. In the game it runs after the intro and before the tutorial:
title → intro → **workshop lesson → seven knowledge cards → "Open Potion Café"** → tutorial → orders.

This repository holds **only the lesson**. It is not a standalone app: it plugs into the game,
[`tarun-figmaboy-838/witchcraft`](https://github.com/tarun-figmaboy-838/witchcraft), and uses its
engine, painted art, characters and audio. Full design and coverage notes:
[docs/LESSON.md](docs/LESSON.md).

## What the learner does

| Chapter | Topic |
| --- | --- |
| 1 | Fractions: equal parts, numerator and denominator (type 3/8) |
| 2 | Like and unlike fractions (compare, sort pairs) |
| 3 | Adding like fractions (2 and 3 addends, predict a level) |
| 4 | More than one whole (13/9 in two tubes; Bolt's 7/8 order) |
| 5 | Subtracting like fractions |
| 6 | Missing amounts (Tutu needs 6/11) |
| 7 | Equivalent fractions (1/4 = 2/8 = 3/12) |
| 8 | Lowest terms (factors, HCF, simplify) |
| 9 | Seven recall cards into Willa's spellbook, then open the café |

Exact integer maths; answers are judged on value and form separately; questions never
auto-advance; wrong answers get targeted hints in Willa's bubble, with more help after a second
miss. Voiced and captioned, with pause, mute, replay, skip, reduced motion, keyboard input and
tap alternatives to every drag.

## What is here

| Path | Contents |
| --- | --- |
| `src/content/lessonSteps.ts` | Every state: starting scene, beats, questions, hint rules, recall cards |
| `src/content/lesson.ts` | Willa's lines, captions and labels |
| `src/lesson/` | Data model, fraction maths, answer judging, beat runner, voice cues |
| `src/lesson/ui/` | Calibrated vessels, fraction plates, board, keypad, choices, sort, magic stream, recall deck, HUD |
| `src/scenes/LessonScene.tsx`, `src/styles/lesson.css` | The lesson scene and its layout |
| `public/assets/audio/vo/ls-*.m4a` | The lesson's voice clips (155, in Willa's voice) |
| `tests/unit/lesson*.test.ts`, `tests/e2e/lesson.spec.ts` | Unit tests (maths, judging, every state, flow, saves) and a browser walkthrough |
| `integration/game-changes.patch` | The changes to existing game files that hook the lesson in (see below) |

## Adding it to the game

The lesson was built on `witchcraft` at commit `4ae7b5e`. From a checkout of the game at that
commit:

```sh
# 1. Copy this repository's src/, public/, tests/ and docs/ folders over the game's
#    (they only add new files).
# 2. Apply the game-side changes:
git apply path/to/witchcraft-lesson/integration/game-changes.patch
# 3. Check:
npm run validate && npm run test:e2e
```

The patch changes 16 game files: the `lesson` phase and its `LESSON_STEP` / `LESSON_FINISHED`
actions in the reducer and state, optional `lessonDone` / `lessonStep` save fields (older saves
count as past the lesson), the lazy-loaded scene in `App.tsx`, the lesson's voice lines and clip
timings, a Dev-menu jump to every state, a replay icon, Willa's placement hooks in `CafeWorld`,
and test updates for the new step in the flow. Orders, scoring, settings and the existing
mechanics are unchanged.
