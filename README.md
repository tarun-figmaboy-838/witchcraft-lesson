# Willa's workshop lesson

The interactive fractions lesson (storyboard states S3–S53, with bridges S24A and S51A) for
**Willa's Potion Café**. In the game it runs after the intro and before the tutorial:
title → intro → **workshop lesson → seven knowledge cards → "Open Potion Café"** → tutorial → orders.

**Play it:** <https://witchcraft-lesson.vercel.app> (Start → the intro → the lesson). Add
`?dev=1` for a small **Dev** tab on the left edge that jumps straight to any lesson state.

This repository holds **only the lesson**. It plugs into the game,
[`tarun-figmaboy-838/witchcraft`](https://github.com/tarun-figmaboy-838/witchcraft), and uses its
engine, painted art, characters and audio. The demo above is built by fetching the game and adding
the lesson to it (see [Building the demo](#building-the-demo)). Full design and coverage notes:
[docs/LESSON.md](docs/LESSON.md).

## What the learner does

| Chapter | Topic |
| --- | --- |
| 1 | Fractions: equal parts, numerator and denominator (type 3/8) |
| 2 | Like and unlike fractions: compare, then swipe pairs into the Like and Unlike holders |
| 3 | Adding like fractions (2 and 3 addends, predict a level) |
| 4 | More than one whole (13/9 in two tubes; Bolt's 7/8 order) |
| 5 | Subtracting like fractions |
| 6 | Missing amounts (Tutu needs 6/11) |
| 7 | Equivalent fractions (1/4 = 2/8 = 3/12) |
| 8 | Lowest terms (factors, HCF, simplify) |
| 9 | Seven knowledge cards onto a collection shelf, then open the café |

Exact integer maths in calibrated measuring tubes (flat 2D glass, equal heights hold equal
amounts); answers are judged on value and form separately; questions never auto-advance; wrong
answers get targeted hints in the narration box, with more help after a second miss. Voiced and
captioned word by word, with pause, mute, replay, reduced motion and keyboard input. The lesson
cannot be skipped (only the rotate notice on an upright phone offers a way on).

## What is here

| Path | Contents |
| --- | --- |
| `src/content/lessonSteps.ts` | Every state: starting scene, beats, questions, hint rules, knowledge cards |
| `src/content/lesson.ts` | Willa's lines, captions and labels |
| `src/lesson/` | Data model, fraction maths, answer judging, beat runner, voice cues |
| `src/lesson/ui/` | Calibrated tubes, fraction plates, board, keypad, choices, swipe deck, magic stream, knowledge cards, top bar |
| `src/scenes/LessonScene.tsx`, `src/styles/lesson.css` | The lesson scene and its layout |
| `public/assets/art/ui/lesson-*.webp` | The lesson's painted art (Figma AI): the measuring tube and its shine, the swipe card, its holders and the collected-pair tile |
| `public/assets/audio/vo/ls-*.m4a` | The lesson's voice clips (in Willa's voice) |
| `tests/unit/lesson*.test.ts`, `tests/e2e/lesson.spec.ts` | Unit tests (maths, judging, every state, flow, saves) and a browser walkthrough |
| `integration/game-changes.patch` | The changes to existing game files that hook the lesson in (see below) |
| `integration/build-demo.sh`, `vercel.json` | Build of the playable demo |

## Building the demo

`bash integration/build-demo.sh` (Node 20.19 or newer) fetches the game at the commit the lesson
was built on (`4ae7b5e`), copies this repository's `src/`, `public/`, `tests/` and `docs/` into
it, applies `integration/game-changes.patch`, installs the game's packages and builds it into
`dist/`. Vercel runs the same script for every push to `main` (`vercel.json`), so the demo always
shows this repository's latest lesson.

## Adding it to the game

From a checkout of the game at commit `4ae7b5e`:

```sh
# 1. Copy this repository's src/, public/, tests/ and docs/ folders over the game's
#    (they only add new files).
# 2. Apply the game-side changes:
git apply path/to/witchcraft-lesson/integration/game-changes.patch
# 3. Check:
npm run validate && npm run test:e2e
```

The patch changes 19 game files: the `lesson` phase and its `LESSON_STEP` / `LESSON_FINISHED`
actions in the reducer and state, optional `lessonDone` / `lessonStep` save fields (older saves
count as past the lesson), the lazy-loaded scene in `App.tsx`, the lesson's voice lines and clip
timings, the lesson's painted art in the art manifest, its pipeline jobs and image variables, a
Dev-menu jump to every state, a replay icon, Willa's placement hooks in `CafeWorld`, and test
updates for the new step in the flow (and new contrast pairs). Orders, scoring, settings and the
existing mechanics are unchanged.
