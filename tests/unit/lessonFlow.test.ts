import { describe, expect, it } from 'vitest';
import { gameReducer, safeResumePhase } from '../../src/game/reducer';
import { parseSave, stateFromSave, toSaveData } from '../../src/game/save';
import { selectCoins } from '../../src/game/selectors';
import type { GameAction, GameState } from '../../src/game/state';
import { createInitialState } from '../../src/game/state';

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, state);
const inLesson = () => run(createInitialState(), { type: 'NEW_GAME' }, { type: 'INTRO_FINISHED' });

describe('the workshop lesson in the game flow', () => {
  it('comes between the intro and the tutorial, once', () => {
    let state = inLesson();
    expect(state.phase).toBe('lesson');
    expect(state.lessonStep).toBe(0);
    state = run(state, { type: 'LESSON_STEP', step: 5 });
    expect(state.lessonStep).toBe(5);
    state = run(state, { type: 'LESSON_FINISHED' });
    expect(state.phase).toBe('tutorial');
    expect(state.lessonDone).toBe(true);
    // A second finish (double tap, stale callback) changes nothing.
    expect(run(state, { type: 'LESSON_FINISHED' })).toBe(state);
  });

  it('never touches coins, orders or scores', () => {
    const before = inLesson();
    const after = run(before, { type: 'LESSON_STEP', step: 30 }, { type: 'LESSON_FINISHED' });
    expect(selectCoins(after)).toBe(0);
    expect(after.orderIndex).toBe(before.orderIndex);
    expect(after.completed).toEqual(before.completed);
    expect(after.missCounts).toEqual(before.missCounts);
  });

  it('ignores lesson actions outside the lesson and invalid steps', () => {
    const title = createInitialState();
    expect(run(title, { type: 'LESSON_STEP', step: 3 })).toBe(title);
    expect(run(title, { type: 'LESSON_FINISHED' })).toBe(title);
    const state = inLesson();
    expect(run(state, { type: 'LESSON_STEP', step: -1 })).toBe(state);
    expect(run(state, { type: 'LESSON_STEP', step: 1.5 })).toBe(state);
  });

  it('skips straight to the game when the tutorial was already done', () => {
    const state = run(createInitialState(), { type: 'DEV_JUMP', target: { screen: 'lesson', step: 52 } });
    const done = run({ ...state, tutorialDone: true }, { type: 'LESSON_FINISHED' });
    expect(done.phase).not.toBe('tutorial');
    expect(done.lessonDone).toBe(true);
  });

  it('returns to the same lesson state after replaying the intro', () => {
    let state = run(inLesson(), { type: 'LESSON_STEP', step: 12 });
    state = run(state, { type: 'REPLAY_INTRO' });
    expect(state.phase).toBe('intro');
    state = run(state, { type: 'INTRO_FINISHED' });
    expect(state.phase).toBe('lesson');
    expect(state.lessonStep).toBe(12);
  });

  it('dev jump opens any lesson state; later jumps count the lesson as done', () => {
    const state = run(createInitialState(), { type: 'DEV_JUMP', target: { screen: 'lesson', step: 20 } });
    expect(state.phase).toBe('lesson');
    expect(state.lessonStep).toBe(20);
    expect(run(state, { type: 'DEV_JUMP', target: { screen: 'tutorial' } }).lessonDone).toBe(true);
  });
});

describe('saving lesson progress', () => {
  it('resumes in the lesson at the saved state', () => {
    const state = run(inLesson(), { type: 'LESSON_STEP', step: 17 });
    const restored = stateFromSave(parseSave(JSON.parse(JSON.stringify(toSaveData(state))))!);
    expect(restored.lessonStep).toBe(17);
    expect(restored.lessonDone).toBe(false);
    expect(safeResumePhase(restored)).toBe('lesson');
  });

  it('treats older saves without lesson fields as past the lesson when play had moved on', () => {
    const played = run(inLesson(), { type: 'LESSON_FINISHED' }, { type: 'TUTORIAL_FINISHED' });
    const legacy = JSON.parse(JSON.stringify(toSaveData(played)));
    delete legacy.lessonDone;
    delete legacy.lessonStep;
    const restored = stateFromSave(parseSave(legacy)!);
    expect(restored.lessonDone).toBe(true);
    expect(restored.lessonStep).toBe(0);
    expect(safeResumePhase(restored)).not.toBe('lesson');
  });

  it('rejects a nonsense lesson step instead of trusting it', () => {
    const save = JSON.parse(JSON.stringify(toSaveData(inLesson())));
    save.lessonStep = -4;
    expect(parseSave(save)!.lessonStep).toBe(0);
  });
});
